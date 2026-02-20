import { add, type Duration } from "date-fns";
import { HTTPException } from "hono/http-exception";
import { jwt, sign } from "hono/jwt";
import type { JWTPayload } from "hono/utils/jwt/types";
import { createMiddleware } from "../createApp";
import { securityConfig } from "../config/env";
import type { User } from "@storage/database";

export const JwtRefreshCookieName = "refresh_token";

export type UserPayload = {
  id: User["id"];
  email: User["email"];
  exp?: number;
  jti?: string;
} & JWTPayload;

export const tokenLifeTime = {
  accessToken: { minutes: 15 },
  refreshToken: { days: 7 },
};

export function getTokenLifeTime(duration: Duration | Date) {
  if (duration instanceof Date) {
    return Math.floor(duration.getTime() / 1000);
  } else {
    return getTokenLifeTime(add(new Date(), duration));
  }
}

/**
 * Get duration in seconds from a Duration object (for cookie maxAge)
 */
export function getDurationInSeconds(duration: Duration): number {
  const now = new Date();
  const future = add(now, duration);
  return Math.floor((future.getTime() - now.getTime()) / 1000);
}

let refreshTokenCounter = 0;

export function signAccessToken(payload: object, options?: { exp?: Date }) {
  const exp = getTokenLifeTime(options?.exp ?? tokenLifeTime.accessToken);
  return sign({ ...payload, exp, aud: "access" }, securityConfig.jwtSecret);
}

export function signRefreshToken(payload: object, options?: { exp?: Date }) {
  const exp = getTokenLifeTime(options?.exp ?? tokenLifeTime.refreshToken);
  const jti = `token-${refreshTokenCounter++}`;
  return sign({ ...payload, jti, exp, aud: "refresh" }, securityConfig.jwtSecret);
}

export const jwtMiddleware = createMiddleware((c, next) =>
  jwt({
    secret: securityConfig.jwtSecret,
    // cookie: JwtCookieName,
    alg: "HS256",
    verification: {
      aud: "access",
    },
  })(c, next),
);

export const bearerMiddleware = createMiddleware((c, next) => {
  const bearerToken = c.req.header("Authorization");
  if (!bearerToken) {
    throw new HTTPException(401, { message: "No Bearer token provided." });
  }
  const [scheme, token] = bearerToken.split(" ");

  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw new HTTPException(401, { message: "Missing or invalid Authorization header." });
  }

  return jwtMiddleware(c, next);
});
