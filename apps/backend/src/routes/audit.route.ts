import { createRoute, z } from "@hono/zod-openapi";
import { desc } from "drizzle-orm";
import { createSchemaFactory } from "drizzle-zod";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";
import { db } from "../db";
import { adminOnlyMiddleware, bearerMiddleware } from "../lib/auth";
import { createOpenApiRoute } from "../lib/createApp";
import { Schema } from "@storage/database";

const app = createOpenApiRoute();

const { createSelectSchema } = createSchemaFactory({ zodInstance: z });

const AuditLogSchema = createSelectSchema(Schema.auditLog, {
  id: (schema) => schema.openapi({ example: 1 }),
  timestamp: (schema) => schema.openapi({ example: "2025-12-08T13:38:49.656Z" }),
  userId: (schema) => schema.openapi({ example: 1 }),
  action: (schema) => schema.openapi({ example: "CREATE" }),
  tableName: (schema) => schema.openapi({ example: "items" }),
  recordId: (schema) => schema.openapi({ example: 2 }),
  newValue: (schema) =>
    schema.openapi({
      example: {
        id: 1,
        name: "Milk",
        subtype: "UHT",
        amount: 2,
        location: "Fridge",
        minimum: 1,
      },
    }),
}).openapi("AuditLogEntry");

const routes = {
  getAuditLog: createRoute({
    method: "get",
    path: "/",
    tags: ["audit"],
    summary: "Get audit log entries",
    description: "Retrieves a list of audit log entries, newest first.",
    security: [{ bearerAuth: [] }],
    middleware: [bearerMiddleware, adminOnlyMiddleware],
    responses: {
      [HttpStatusCodes.OK]: jsonContent(z.object({ log: z.array(AuditLogSchema) }), "List of audit log entries"),
      [HttpStatusCodes.UNAUTHORIZED]: jsonContent(
        z.object({ message: z.string().openapi({ example: "Unauthorized" }) }),
        "Unauthorized - invalid or missing token",
      ),
      [HttpStatusCodes.FORBIDDEN]: jsonContent(z.object({ message: z.string().openapi({ example: "Forbidden" }) }), "Forbidden - admin access required"),
    },
  }),
};

app.openapi(routes.getAuditLog, async (c) => {
  const logEntries = await db.select().from(Schema.auditLog).orderBy(desc(Schema.auditLog.timestamp));
  return c.json({ log: logEntries }, 200);
});

export default app;
