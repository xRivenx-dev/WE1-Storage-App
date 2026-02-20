import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { isProduction, securityConfig } from "../config/env";
import type { HonoEnv } from "../createApp";
import { Logger } from "../Logger";

const CSRF_TOKEN_NAME = "csrf_token";
const CSRF_HEADER_NAME = "x-csrf-token";

const logger = new Logger("auth/csrf");

/**
 * Generate a cryptographically secure random CSRF token
 */
function generateCSRFToken(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * CSRF Protection Middleware
 * Protects against Cross-Site Request Forgery attacks by validating CSRF tokens
 */
export const csrfProtection = createMiddleware<HonoEnv>(async (c, next) => {
  const method = c.req.method.toUpperCase();

  // Skip OPTIONS requests (preflight) and safe methods
  if (!["POST", "PUT", "DELETE", "PATCH"].includes(method)) {
    await next();
    return;
  }

  const cookieToken = getCookie(c, CSRF_TOKEN_NAME);
  const headerToken = c.req.header(CSRF_HEADER_NAME);

  // Try to get token from JSON body
  let bodyToken: string | null = null;
  try {
    if (c.req.header("content-type")?.includes("application/json")) {
      const body = await c.req.json();
      bodyToken = body?.csrfToken || null;
    }
  } catch {
    // Ignore JSON parsing errors
  }

  const submittedToken = headerToken || bodyToken;

  logger.debug(`${cookieToken} ${submittedToken}`);

  // Validate CSRF token
  if (!cookieToken || !submittedToken || cookieToken !== submittedToken) {
    logger.debug(`CSRF token validation failed: Cookie: ${cookieToken}, Submitted: ${submittedToken}`);
    return c.json(
      {
        error: "CSRF token validation failed",
        message: "Invalid or missing CSRF token",
      },
      HttpStatusCodes.FORBIDDEN,
    );
  }

  await next();
});

/**
 * Middleware to set CSRF token in cookie for GET requests
 */
export const setCSRFToken = createMiddleware<HonoEnv>(async (c, next) => {
  const method = c.req.method.toUpperCase();

  // Skip OPTIONS requests (preflight)
  if (method === "OPTIONS") {
    await next();
    return;
  }

  if (method === "GET") {
    let csrfToken = getCookie(c, CSRF_TOKEN_NAME);

    if (!csrfToken) {
      csrfToken = generateCSRFToken();
      setCookie(c, CSRF_TOKEN_NAME, csrfToken, {
        httpOnly: false,
        secure: isProduction(),
        sameSite: isProduction() ? "None" : "Lax",
        path: "/",
        maxAge: securityConfig.csrfCookieMaxAge,
        domain: securityConfig.cookieDomain,
      });
    }

    // Make CSRF token available to the response
    c.set("csrfToken", csrfToken);
  }

  await next();
});

/**
 * Get CSRF token for the current request
 */
export function getCSRFToken(c: Context): string | undefined {
  return c.get("csrfToken") || getCookie(c, CSRF_TOKEN_NAME);
}
