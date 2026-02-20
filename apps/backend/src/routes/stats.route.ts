import { createRoute, z } from "@hono/zod-openapi";
import { count, eq, lte, and, isNotNull, gt } from "drizzle-orm";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";
import { db } from "../db";
import { bearerMiddleware } from "../lib/auth";
import { createOpenApiRoute } from "../lib/createApp";
import { Schema } from "@storage/database";

const StatsSchema = z
  .object({
    totalItems: z.number().openapi({ example: 150 }),
    lowStockCount: z.number().openapi({ example: 12 }),
    outOfStockCount: z.number().openapi({ example: 5 }),
    shoppingListCount: z.number().openapi({ example: 8 }),
  })
  .openapi("Stats");

const routes = {
  getStats: createRoute({
    method: "get",
    path: "/",
    tags: ["stats"],
    summary: "Get dashboard statistics",
    description: "Returns counts for dashboard: total items, low stock, out of stock, and shopping list items.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    responses: {
      [HttpStatusCodes.OK]: jsonContent(StatsSchema, "Dashboard statistics"),
    },
  }),
};

const app = createOpenApiRoute();

app.openapi(routes.getStats, async (c) => {
  const [totalResult] = await db.select({ count: count() }).from(Schema.items);
  const totalItems = totalResult?.count ?? 0;

  const [outOfStockResult] = await db.select({ count: count() }).from(Schema.items).where(eq(Schema.items.amount, 0));
  const outOfStockCount = outOfStockResult?.count ?? 0;

  const [lowStockResult] = await db
    .select({ count: count() })
    .from(Schema.items)
    .where(and(lte(Schema.items.amount, Schema.items.minimum), gt(Schema.items.amount, 0), isNotNull(Schema.items.minimum)));
  const lowStockCount = lowStockResult?.count ?? 0;

  const [shoppingResult] = await db.select({ count: count() }).from(Schema.shoppingItems);
  const shoppingListCount = shoppingResult?.count ?? 0;

  return c.json(
    {
      totalItems,
      lowStockCount,
      outOfStockCount,
      shoppingListCount,
    },
    200,
  );
});

export default app;
