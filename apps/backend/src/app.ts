import { swaggerUI } from "@hono/swagger-ui";
import type { OpenAPIObjectConfigure } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { csrfProtection, JwtRefreshCookieName, setCSRFToken } from "./lib/auth";
import { createOpenApiRoute, type HonoEnv } from "./lib/createApp";
import AuditRoute from "./routes/audit.route";
import AuthRoute, { baseRoute as authBaseRoute } from "./routes/auth.route";
import ItemsRoute from "./routes/items.route";
import LocationsRoute from "./routes/locations.route";
import OAuthRoute from "./routes/oauth.route";
import SettingsRoute from "./routes/settings.route";
import ShoppingListRoute from "./routes/shopping-list.route";
import StatsRoute from "./routes/stats.route";
import UsersRoute from "./routes/users.route";
import { env } from "./lib/config/env";

const app = createOpenApiRoute();

export const openApiConfig = {
  openapi: "3.1.0",
  info: { title: "Storage App", version: "0.2" },
  tags: [
    { name: "auth" },
    { name: "items" },
    { name: "shopping-list" },
    { name: "users" },
    { name: "audit" },
    { name: "oauth" },
    { name: "settings" },
    { name: "stats" },
    { name: "locations" },
  ],
} satisfies OpenAPIObjectConfigure<HonoEnv, never>;

app.openAPIRegistry.registerComponent("securitySchemes", "cookieAuth", {
  type: "apiKey",
  in: "cookie",
  name: JwtRefreshCookieName,
});

app.openAPIRegistry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  name: "access_token",
  bearerFormat: "JWT",
});

app.use(logger());

const allowedOrigins = env.FRONTEND_URL.split(",").map((url) => url.trim());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
    exposeHeaders: ["Content-Length"],
  }),
);

// Apply CSRF protection middleware
app.use(setCSRFToken);
app.use(csrfProtection);

// CSRF token endpoint
app.get("/csrf-token", (c) => {
  const csrfToken = c.get("csrfToken");
  return c.json({ csrfToken });
});

app.route(authBaseRoute, AuthRoute);
app.route("/items", ItemsRoute);
app.route("/shopping-list", ShoppingListRoute);
app.route("/users", UsersRoute);
app.route("/audit", AuditRoute);
app.route("/oauth", OAuthRoute);
app.route("/settings", SettingsRoute);
app.route("/stats", StatsRoute);
app.route("/locations", LocationsRoute);

app.doc("/docs", openApiConfig);
app.get("/docs/ui", swaggerUI({ url: "/docs" }));

app.getOpenAPI31Document(openApiConfig);

export default app;
