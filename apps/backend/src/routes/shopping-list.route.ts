import { createRoute, z } from "@hono/zod-openapi";
import { eq } from "drizzle-orm";
import { createSchemaFactory } from "drizzle-zod";
import { db } from "../db";
import { bearerMiddleware } from "../lib/auth";
import { createOpenApiRoute } from "../lib/createApp";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";
import ShoppingItemManager from "../api/ShoppingItemManager";
import { Schema } from "@storage/database";
import { createAuditLogEntry } from "../lib/monitoring/audit";

const app = createOpenApiRoute();

const { createInsertSchema } = createSchemaFactory({ zodInstance: z });

const ShoppingListItemSchema = createInsertSchema(Schema.shoppingItems, {
  id: (schema) => schema.openapi({ example: 1 }),
  amount: (schema) => schema.openapi({ example: 5, default: 1 }),
  itemId: (schema) => schema.openapi({ example: 1 }),
}).openapi("ShoppingListItem");

const ShoppingListItemWithDetailsSchema = z
  .object({
    id: z.number().openapi({ example: 1 }),
    amount: z.number().openapi({ example: 5 }),
    itemId: z.number().openapi({ example: 1 }),
    itemName: z.string().openapi({ example: "Milk" }),
    itemAmount: z.number().openapi({ example: 2, description: "Current amount in stock" }),
  })
  .openapi("ShoppingListItemWithDetails");

const CreateShoppingListItemSchema = ShoppingListItemSchema.omit({ id: true });
const UpdateShoppingListItemSchema = CreateShoppingListItemSchema.partial();

const routes = {
  getAll: createRoute({
    method: "get",
    path: "/",
    tags: ["shopping-list"],
    summary: "Get all shopping list items",
    description: "Retrieves all items currently on the shopping list with sorting and searching.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      query: z.object({
        search: z.string().optional().openapi({
          example: "milk",
          description: "Search term to filter items by name",
        }),
        sortBy: z.enum(["itemName", "amount", "itemAmount"]).optional().openapi({
          example: "itemName",
          description: "Sort items by this field",
        }),
        sortOrder: z.enum(["asc", "desc"]).optional().openapi({
          example: "asc",
          description: "Sort order (ascending or descending)",
        }),
      }),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          shoppingList: z.array(ShoppingListItemWithDetailsSchema),
        }),
        "Get all shopping list items",
      ),
    },
  }),
  create: createRoute({
    method: "post",
    path: "/",
    tags: ["shopping-list"],
    summary: "Create a new shopping list item",
    description: "Adds a new item to the shopping list.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      body: jsonContent(CreateShoppingListItemSchema, "Create a new shopping list item"),
    },
    responses: {
      [HttpStatusCodes.CREATED]: { description: "Shopping list item created" },
    },
  }),
  getOne: createRoute({
    method: "get",
    path: "/{id}",
    tags: ["shopping-list"],
    summary: "Get a single shopping list item",
    description: "Retrieves a single shopping list item by its ID.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      params: z.object({
        id: z.string(),
      }),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(ShoppingListItemSchema, "Get a single shopping list item"),
      [HttpStatusCodes.NOT_FOUND]: { description: "Item not found" },
    },
  }),
  update: createRoute({
    method: "put",
    path: "/{id}",
    tags: ["shopping-list"],
    summary: "Update a shopping list item",
    description: "Updates an existing item on the shopping list.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      body: jsonContent(UpdateShoppingListItemSchema, "Update a shopping list item"),
      params: z.object({
        id: z.string(),
      }),
    },
    responses: {
      200: { description: "Shopping list item updated" },
    },
  }),
  delete: createRoute({
    method: "delete",
    path: "/{id}",
    tags: ["shopping-list"],
    summary: "Delete a shopping list item",
    description: "Deletes an item from the shopping list by its ID.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      params: z.object({
        id: z.string(),
      }),
    },
    responses: {
      200: { description: "Shopping list item deleted" },
    },
  }),
};

app.openapi(routes.getAll, async (c) => {
  const { search, sortBy, sortOrder } = c.req.valid("query");
  const items = await ShoppingItemManager.getAllShoppingItems(search, sortBy as any, sortOrder as any);
  return c.json({ shoppingList: items });
});

app.openapi(routes.create, async (c) => {
  const itemData = c.req.valid("json");
  const user = c.get("jwtPayload");
  const [newItem] = await db.insert(Schema.shoppingItems).values(itemData).returning();

  if (newItem) {
    createAuditLogEntry({
      action: "CREATE",
      userId: user.id,
      recordId: newItem.id,
      tableName: "shopping-list",
      newValue: newItem,
    });
  }
  return c.json({ message: "Shopping list item created" }, 201);
});

app.openapi(routes.getOne, async (c) => {
  const { id } = c.req.valid("param");
  const itemId = Number.parseInt(id, 10);
  const [item] = await db.select().from(Schema.shoppingItems).where(eq(Schema.shoppingItems.id, itemId));

  if (!item) {
    return c.json({ message: "Item not found" }, 404);
  }
  return c.json(item);
});

app.openapi(routes.update, async (c) => {
  const { id } = c.req.valid("param");
  const itemData = c.req.valid("json");
  const user = c.get("jwtPayload");
  const itemId = Number.parseInt(id, 10);

  const [oldItem] = await db.select().from(Schema.shoppingItems).where(eq(Schema.shoppingItems.id, itemId));
  const [newItem] = await db.update(Schema.shoppingItems).set(itemData).where(eq(Schema.shoppingItems.id, itemId)).returning();

  if (newItem && oldItem) {
    createAuditLogEntry({
      action: "UPDATE",
      userId: user.id,
      recordId: itemId,
      tableName: "shopping-list",
      oldValue: oldItem,
      newValue: newItem,
    });
  }

  return c.json({ message: "Shopping list item updated" });
});

app.openapi(routes.delete, async (c) => {
  const { id } = c.req.valid("param");
  const user = c.get("jwtPayload");
  const itemId = Number.parseInt(id, 10);

  const [oldItem] = await db.select().from(Schema.shoppingItems).where(eq(Schema.shoppingItems.id, itemId));

  await db.delete(Schema.shoppingItems).where(eq(Schema.shoppingItems.id, itemId));

  if (oldItem) {
    createAuditLogEntry({
      action: "DELETE",
      userId: user.id,
      recordId: itemId,
      tableName: "shopping-list",
      oldValue: oldItem,
    });
  }

  return c.json({ message: "Shopping list item deleted" });
});

export default app;
