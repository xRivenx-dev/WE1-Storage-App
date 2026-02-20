import { createMiddleware } from "hono/factory";
import * as HttpStatusCodes from "stoker/http-status-codes";
import type { HonoEnv } from "./createApp";
import { securityConfig } from "./config/env";

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

// In-memory store for rate limiting (in production, use Redis or similar)
const rateLimitStore: RateLimitStore = {};

interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  message?: string;
  skipSuccessfulRequests?: boolean;
}

/**
 * Clean up expired rate limit entries
 */
function cleanupExpiredEntries() {
  const now = Date.now();
  for (const key in rateLimitStore) {
    const entry = rateLimitStore[key];
    if (entry && entry.resetTime < now) {
      delete rateLimitStore[key];
    }
  }
}

/**
 * Get client identifier (IP address + User-Agent for better uniqueness)
 */
function getClientId(c: any): string {
  const ip = c.req.header("cf-connecting-ip") || c.req.header("x-forwarded-for") || c.req.header("x-real-ip") || "unknown";
  const userAgent = c.req.header("user-agent") || "unknown";
  return `${ip}:${Buffer.from(userAgent).toString("base64").slice(0, 20)}`;
}

/**
 * Rate limiting middleware factory
 * @param config Rate limiting configuration
 * @returns Hono middleware
 */
export function rateLimit(config: RateLimitConfig) {
  return createMiddleware<HonoEnv>(async (c, next) => {
    const clientId = getClientId(c);
    const now = Date.now();

    // Clean up expired entries periodically (every 100 requests)
    if (Math.random() < 0.01) {
      cleanupExpiredEntries();
    }

    // Get or create rate limit entry
    let entry = rateLimitStore[clientId];

    if (!entry || entry.resetTime < now) {
      // Create new entry or reset expired one
      entry = {
        count: 0,
        resetTime: now + config.windowMs,
      };
      rateLimitStore[clientId] = entry;
    }

    // Increment request count
    entry.count++;

    // Check if limit exceeded
    if (entry.count > config.maxRequests) {
      const resetTimeSeconds = Math.ceil((entry.resetTime - now) / 1000);

      return c.json(
        {
          error: "Rate limit exceeded",
          message: config.message || `Too many requests. Try again in ${resetTimeSeconds} seconds.`,
          retryAfter: resetTimeSeconds,
        },
        HttpStatusCodes.TOO_MANY_REQUESTS,
        {
          "Retry-After": resetTimeSeconds.toString(),
          "X-RateLimit-Limit": config.maxRequests.toString(),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": entry.resetTime.toString(),
        },
      );
    }

    // Add rate limit headers
    c.header("X-RateLimit-Limit", config.maxRequests.toString());
    c.header("X-RateLimit-Remaining", (config.maxRequests - entry.count).toString());
    c.header("X-RateLimit-Reset", entry.resetTime.toString());

    await next();
  });
}

/**
 * Predefined rate limiters for different use cases
 */
export const rateLimiters = {
  // Strict rate limiting for authentication endpoints
  auth: rateLimit({
    windowMs: securityConfig.rateLimitWindowMs,
    maxRequests: 1000, //securityConfig.rateLimitMaxRequests,
    message: "Too many authentication attempts. Please try again later.",
  }),

  // More lenient rate limiting for general API endpoints
  api: rateLimit({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 100, // 100 requests per minute
    message: "API rate limit exceeded. Please slow down your requests.",
  }),

  // Very strict rate limiting for password reset
  passwordReset: rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 3, // 3 password reset attempts per hour
    message: "Too many password reset attempts. Please try again later.",
  }),
};

/**
 * Clear rate limit for a specific client (useful after successful login)
 */
export function clearRateLimit(c: any): void {
  const clientId = getClientId(c);
  delete rateLimitStore[clientId];
}
