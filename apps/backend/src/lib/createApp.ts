import { OpenAPIHono } from "@hono/zod-openapi";
import type { Env } from "bun";
import type { Context } from "hono";
import { env } from "hono/adapter";
import { createMiddleware as createHonoMiddleware } from "hono/factory";
import type { JwtVariables } from "hono/jwt";
import { Hono } from "hono/tiny";
import type { UserPayload } from "./auth";

export type Bindings = {
  JWT_SECRET: string;
  NODE_ENV?: string;
};

export type HonoEnv = {
  Bindings: Bindings;
  Variables: JwtVariables<UserPayload> & {
    csrfToken: string;
  };
};

export const envs = (c?: Context<HonoEnv>) => (c ? env<Bindings>(c) : (Bun.env as Env & NodeJS.ProcessEnv & ImportMetaEnv & Bindings));

export function createRoute() {
  return new Hono<HonoEnv>({
    strict: false,
  });
}

export function createOpenApiRoute() {
  return new OpenAPIHono<HonoEnv>({
    strict: false,
  });
}

export const createMiddleware = createHonoMiddleware<HonoEnv>;
