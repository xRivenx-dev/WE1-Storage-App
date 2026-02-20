import { createRoute, z } from "@hono/zod-openapi";
import { type Items, Schema, stockStatus } from "@storage/database";
import { eq } from "drizzle-orm";
import { createSchemaFactory } from "drizzle-zod";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";
import ItemManager, { ItemError } from "../api/ItemManager";
import { db } from "../db";
import { bearerMiddleware, jwtMiddleware } from "../lib/auth";
import { createOpenApiRoute } from "../lib/createApp";
import { checkLowStockItems, getLowStockStatistics, sendLowStockNotifications } from "../lib/monitoring/lowStockMonitor";

const app = createOpenApiRoute();

const { createInsertSchema } = createSchemaFactory({ zodInstance: z });

const ItemSchema = createInsertSchema(Schema.items, {
  id: (schema) => schema.openapi({ example: 1 }),
  name: (schema) => schema.openapi({ example: "Milk" }),
  subtype: (schema) => schema.openapi({ example: "UHT" }),
  amount: (schema) => schema.openapi({ example: 1, default: 0 }),
  locationId: (schema) => schema.openapi({ example: 1 }),
  minimum: (schema) => schema.openapi({ example: 1, default: 0 }),
}).openapi("Item");

const ItemWithLocationSchema = ItemSchema.extend({
  location: z.string().openapi({ example: "Fridge" }),
}).openapi("ItemWithLocation");

const CreateItemSchema = ItemSchema.omit({ id: true });
const UpdateItemSchema = CreateItemSchema.partial();

const routes = {
  getAll: createRoute({
    method: "get",
    path: "/",
    tags: ["items"],
    summary: "Get all items",
    description: "Retrieves a list of all items in the storage with optional search filtering, pagination, and faceted counts.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      query: z.object({
        search: z.string().optional().openapi({
          example: "milk",
          description: "Search term to filter items by name, weight, or subtype",
        }),
        searchIn: z
          .string()
          .transform((val) => val?.split(","))
          .optional()
          .openapi({
            example: "name,weight,subtype",
            description: "Columns to search in (defaults to name,weight,subtype)",
          }),
        location: z
          .string()
          .optional()
          .transform((val) => val?.split(","))
          .openapi({
            example: "Freezer,Fridge",
            description: "Filter items by location Name (comma-separated)",
          }),
        amount: z
          .string()
          .optional()
          .transform((val) => val?.split(",").map((val) => (!val ? undefined : Number(val))))
          .openapi({
            example: "1,4",
            description: "Filter items with amount greater than or equal to this value",
          }),
        minimum: z
          .string()
          .optional()
          .transform((val) => val?.split(",").map(Number))
          .openapi({
            example: "10,20",
            description: "Filter items with amount less than or equal to this value",
          }),
        stockStatus: z.enum(stockStatus).optional().openapi({
          example: "low",
          description: "Filter by stock status: low (amount <= minimum), out (amount = 0), ok (amount > minimum)",
        }),
        sortBy: z.enum(["name", "amount", "locationId", "subtype", "weight", "minimum"]).optional().openapi({
          example: "name",
          description: "Sort items by this field",
        }),
        sortOrder: z.enum(["asc", "desc"]).optional().openapi({
          example: "asc",
          description: "Sort order (ascending or descending)",
        }),
        page: z
          .string()
          .optional()
          .transform((val) => (val ? parseInt(val, 10) : 1))
          .openapi({
            example: "1",
            description: "Page number (defaults to 1)",
          }),
        limit: z
          .string()
          .optional()
          .transform((val) => (val ? parseInt(val, 10) : 20))
          .openapi({
            example: "20",
            description: "Items per page (defaults to 20)",
          }),
      }),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          items: z.array(ItemWithLocationSchema),
          pagination: z.object({
            page: z.number().openapi({ example: 1 }),
            limit: z.number().openapi({ example: 20 }),
            totalItems: z.number().openapi({ example: 100 }),
            totalPages: z.number().openapi({ example: 5 }),
          }),
          facets: z.object({
            locations: z.array(
              z.object({
                value: z.string().openapi({ example: "Fridge" }),
                count: z.number().openapi({ example: 5 }),
              }),
            ),
            stockStatus: z.array(
              z.object({
                value: z.enum(stockStatus),
                count: z.number().openapi({ example: 3 }),
              }),
            ),
            totalCount: z.number().openapi({ example: 100 }),
          }),
        }),
        "Get all items with pagination and faceted filters",
      ),
    },
  }),
  create: createRoute({
    method: "post",
    path: "/",
    tags: ["items"],
    summary: "Create a new item",
    description: "Adds a new item to the storage.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      body: jsonContent(CreateItemSchema, "Create a new item"),
    },
    responses: {
      [HttpStatusCodes.CREATED]: jsonContent(z.object({ message: z.string().openapi({ example: "Item created successfully" }) }), "Item created successfully"),
      [HttpStatusCodes.BAD_REQUEST]: jsonContent(z.object({ message: z.string().openapi({ example: "Could not create item" }) }), "Could not create item"),
    },
  }),
  getOne: createRoute({
    method: "get",
    path: "/{id}",
    tags: ["items"],
    summary: "Get a single item",
    description: "Retrieves a single item by its ID.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      params: z.object({
        id: z
          .string()
          .transform((val) => Number(val))
          .openapi({ example: 1, description: "Item id to get." }),
      }),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(ItemWithLocationSchema, "Get a single item"),
      [HttpStatusCodes.NOT_FOUND]: jsonContent(z.object({ message: z.string().openapi({ example: "Item not found" }) }), "Item not found"),
    },
  }),
  update: createRoute({
    method: "put",
    path: "/{id}",
    tags: ["items"],
    summary: "Update an item",
    description: "Updates an existing item's properties.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      body: jsonContent(UpdateItemSchema, "Update an item"),
      params: z.object({
        id: z
          .string()
          .transform((val) => Number(val))
          .openapi({ example: 1, description: "Item id to update." }),
      }),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(z.object({ message: z.string().openapi({ example: "Item updated" }) }), "Item updated"),
      [HttpStatusCodes.BAD_REQUEST]: jsonContent(z.object({ message: z.string().openapi({ example: "Could not update item" }) }), "Could not update item"),
    },
  }),
  delete: createRoute({
    method: "delete",
    path: "/{id}",
    tags: ["items"],
    summary: "Delete an item",
    description: "Deletes an item from the storage by its ID.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      params: z.object({
        id: z
          .string()
          .transform((val) => Number(val))
          .openapi({ example: 1, description: "Id of the item to delete" }),
      }),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(z.object({ message: z.string().openapi({ example: "Item deleted" }) }), "Item deleted"),
      [HttpStatusCodes.BAD_REQUEST]: jsonContent(z.object({ message: z.string().openapi({ example: "Could not delete item" }) }), "Could not delete item"),
    },
  }),
  lowStockCheck: createRoute({
    method: "get",
    path: "/low-stock",
    tags: ["items"],
    summary: "Check for low stock items",
    description: "Returns items that are running low on stock (amount <= minimum).",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          lowStockItems: z.array(
            z.object({
              id: z.number(),
              name: z.string(),
              location: z.string(),
              amount: z.number(),
              minimum: z.number(),
            }),
          ),
          statistics: z.object({
            totalLowStockItems: z.number(),
            criticalItems: z.number(),
            itemsByLocation: z.record(z.string(), z.number()),
          }),
        }),
        "Low stock items and statistics",
      ),
    },
  }),
  lowStockNotify: createRoute({
    method: "post",
    path: "/low-stock/notify",
    tags: ["items"],
    summary: "Send low stock notifications",
    description: "Manually trigger low stock notifications to admin users.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          message: z.string(),
        }),
        "Low stock notifications sent",
      ),
      [HttpStatusCodes.FORBIDDEN]: jsonContent(
        z.object({
          message: z.string(),
        }),
        "Unauthorized. Only admin users can trigger low stock notifications.",
      ),
    },
  }),
};

app.openapi(routes.getAll, async (c) => {
  const { search, searchIn, location, amount, minimum, stockStatus, sortBy, sortOrder, page, limit } = c.req.valid("query");

  const defaultSearchIn = ["name", "weight", "subtype"] as (keyof Items)[];

  const result = await ItemManager.getAllItemsFiltered(
    {
      locations: location ?? [],
      search: {
        searchString: search ?? "",
        searchIn: (searchIn as (keyof Items)[]) ?? defaultSearchIn,
      },
      ranges: [
        {
          col: "amount",
          min: amount?.[0],
          max: amount?.[1],
        },
        {
          col: "minimum",
          min: minimum?.[0],
          max: minimum?.[1],
        },
      ],
      stockStatus,
    },
    { sortBy, sortOrder },
    { page: page ?? 1, limit: limit ?? 20 },
  );

  return c.json({
    items: result.items,
    pagination: result.pagination,
    facets: result.facets,
  });
});

app.openapi(routes.create, async (c) => {
  const itemData = c.req.valid("json");
  const user = c.get("jwtPayload");
  const newItem = await ItemManager.createItem(itemData, user.id);

  if (ItemError.isSameError(newItem)) {
    return c.json({ message: "Could not create item" }, 400);
  }

  return c.json({ message: "Item created successfully" }, 201);
});

app.openapi(routes.getOne, async (c) => {
  const { id } = c.req.valid("param");

  const item = await ItemManager.getItem(id);

  if (ItemError.isSameError(item)) {
    return c.json({ message: "Item not found" }, HttpStatusCodes.NOT_FOUND);
  }
  return c.json(item, 200);
});

app.openapi(routes.update, async (c) => {
  const { id } = c.req.valid("param");
  const itemData = c.req.valid("json");
  const user = c.get("jwtPayload");

  const updatedItem = await ItemManager.updateItem(id, itemData, user.id);

  if (ItemError.isSameError(updatedItem)) {
    return c.json({ message: "Could not update item" }, 400);
  }

  return c.json({ message: "Item updated" });
});

app.openapi(routes.delete, async (c) => {
  const { id } = c.req.valid("param");
  const user = c.get("jwtPayload");

  const deletedItem = await ItemManager.deleteItem(id, user.id);

  if (ItemError.isSameError(deletedItem)) {
    return c.json({ message: "Could not delete item" }, 400);
  }

  return c.json({ message: "Item deleted" });
});

// Low stock monitoring endpoints
app.openapi(routes.lowStockCheck, async (c) => {
  const lowStockItems = await checkLowStockItems();
  const statistics = await getLowStockStatistics();

  return c.json({
    lowStockItems,
    statistics,
  });
});

app.openapi(routes.lowStockNotify, async (c) => {
  const user = c.get("jwtPayload");

  // Check if user is admin (only admins can trigger notifications)
  const [currentUser] = await db.select({ role: Schema.users.role }).from(Schema.users).where(eq(Schema.users.id, user.id));

  if (!currentUser || currentUser.role !== "ADMIN") {
    return c.json({ message: "Unauthorized. Only admin users can trigger low stock notifications." }, 403);
  }

  const notificationsSent = await sendLowStockNotifications();

  return c.json({
    message: `Low stock notifications processed. ${notificationsSent} notifications sent.`,
  });
});

export default app;
