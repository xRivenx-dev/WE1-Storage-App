import { createRoute, z } from "@hono/zod-openapi";
import { eq } from "drizzle-orm";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";
import { db } from "../db";
import { adminOnlyMiddleware, bearerMiddleware } from "../lib/auth";
import { createOpenApiRoute } from "../lib/createApp";
import { Schema } from "@storage/database";

const AppSettingsSchema = z
  .object({
    signupEnabled: z.boolean().openapi({ example: true }),
  })
  .openapi("AppSettings");

const routes = {
  getSettings: createRoute({
    method: "get",
    path: "/",
    tags: ["settings"],
    summary: "Get app settings",
    description: "Returns the current app settings.",
    responses: {
      [HttpStatusCodes.OK]: jsonContent(AppSettingsSchema, "App settings"),
    },
  }),
  updateSettings: createRoute({
    method: "put",
    path: "/",
    tags: ["settings"],
    summary: "Update app settings",
    description: "Updates the app settings (admin only).",
    security: [{ bearerAuth: [] }],
    middleware: [bearerMiddleware, adminOnlyMiddleware],
    request: {
      body: jsonContent(AppSettingsSchema, "Updated settings"),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Settings updated." }),
          settings: AppSettingsSchema,
        }),
        "Settings updated successfully",
      ),
    },
  }),
};

const app = createOpenApiRoute();

export async function getOrCreateSettings() {
  const [settings] = await db.select().from(Schema.appSettings);
  if (settings) return settings;

  const [newSettings] = await db.insert(Schema.appSettings).values({ id: 1, signupEnabled: true }).returning();
  if (!newSettings) {
    throw new Error("Failed to create settings");
  }
  return newSettings;
}

app.openapi(routes.getSettings, async (c) => {
  const settings = await getOrCreateSettings();
  return c.json({ signupEnabled: Boolean(settings.signupEnabled) }, 200);
});

app.openapi(routes.updateSettings, async (c) => {
  const { signupEnabled } = c.req.valid("json");

  await getOrCreateSettings();
  await db.update(Schema.appSettings).set({ signupEnabled }).where(eq(Schema.appSettings.id, 1));

  return c.json(
    {
      message: "Settings updated.",
      settings: { signupEnabled },
    },
    200,
  );
});

export default app;
