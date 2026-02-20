import { desc } from "drizzle-orm";
import ItemManager, { ItemError } from "./api/ItemManager";
import ShoppingItemManager, { ShoppingItemError } from "./api/ShoppingItemManager";
import UserManager from "./api/UserManager";
import type { GraphQLContext } from "./context";
import { db, Schema } from "./db";

export const resolvers = {
  Query: {
    items: async (
      _parent: unknown,
      args: {
        search?: string;
        locationId?: number;
        stockStatus?: "low" | "out" | "ok";
        sortBy?: string;
        sortOrder?: "asc" | "desc";
        page?: number;
        limit?: number;
      },
    ) => {
      const result = await ItemManager.getAllItemsFiltered(
        {
          locationIds: args.locationId ? [args.locationId] : [],
          search: {
            searchString: args.search ?? "",
            searchIn: ["name", "weight", "subtype"],
          },
          ranges: [],
          stockStatus: args.stockStatus,
        },
        {
          sortBy: args.sortBy as "name" | "amount" | "subtype" | "weight" | "minimum",
          sortOrder: args.sortOrder,
        },
        { page: args.page ?? 1, limit: args.limit ?? 20 },
      );

      return {
        items: result.items,
        pagination: result.pagination,
        facets: result.facets,
      };
    },

    item: async (_parent: unknown, args: { id: number }) => {
      const item = await ItemManager.getItem(args.id);
      if (ItemError.isSameError(item)) {
        return null;
      }
      return item;
    },

    shoppingItems: async (_parent: unknown, args: { search?: string; sortBy?: "itemName" | "amount" | "itemAmount"; sortOrder?: "asc" | "desc" }) => {
      return ShoppingItemManager.getAllShoppingItems(args.search, args.sortBy, args.sortOrder);
    },

    shoppingItem: async (_parent: unknown, args: { id: number }) => {
      const item = await ShoppingItemManager.getShoppingItem(args.id);
      if (ShoppingItemError.isSameError(item)) {
        return null;
      }
      return item;
    },

    users: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.user) {
        throw new Error("Unauthorized");
      }
      const currentUser = await UserManager.getUserFromId(context.user.id);
      if (!currentUser || currentUser.role !== "ADMIN") {
        throw new Error("Forbidden: Admin access required");
      }
      const users = await db.select().from(Schema.users);
      return users.map((u) => UserManager.clean(u));
    },

    user: async (_parent: unknown, args: { id: number }, context: GraphQLContext) => {
      if (!context.user) {
        throw new Error("Unauthorized");
      }
      const user = await UserManager.getUserFromId(args.id);
      if (!user) return null;
      return UserManager.clean(user);
    },

    me: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.user) {
        throw new Error("Unauthorized");
      }
      const user = await UserManager.getUserFromId(context.user.id);
      if (!user) return null;
      return UserManager.clean(user);
    },

    auditLog: async (_parent: unknown, args: { limit?: number }, context: GraphQLContext) => {
      if (!context.user) {
        throw new Error("Unauthorized");
      }
      const currentUser = await UserManager.getUserFromId(context.user.id);
      if (!currentUser || currentUser.role !== "ADMIN") {
        throw new Error("Forbidden: Admin access required");
      }

      let query = db.select().from(Schema.auditLog).orderBy(desc(Schema.auditLog.timestamp));
      if (args.limit) {
        query = query.limit(args.limit) as typeof query;
      }

      const entries = await query;
      return entries.map((entry) => ({
        ...entry,
        timestamp: entry.timestamp.toISOString(),
        oldValue: entry.oldValue ? JSON.stringify(entry.oldValue) : null,
        newValue: entry.newValue ? JSON.stringify(entry.newValue) : null,
      }));
    },

    lowStockItems: async () => {
      const allItems = await db.select().from(Schema.items);
      const lowItems = allItems.filter((item) => item.amount <= (item.minimum ?? 0));
      const criticalItems = allItems.filter((item) => item.amount === 0);

      const locationIdCounts: Record<number, number> = {};
      for (const item of lowItems) {
        if (item.locationId !== null) {
          locationIdCounts[item.locationId] = (locationIdCounts[item.locationId] || 0) + 1;
        }
      }

      const locations = await ItemManager.getAllLocations();
      const locationMap = new Map(locations.map((l) => [l.id, l.name]));

      return {
        items: await Promise.all(
          lowItems.map(async (item) => ({
            id: item.id,
            name: item.name,
            locationId: item.locationId,
            location: item.locationId ? (locationMap.get(item.locationId) ?? null) : null,
            amount: item.amount,
            minimum: item.minimum ?? 0,
          })),
        ),
        statistics: {
          totalLowStockItems: lowItems.length,
          criticalItems: criticalItems.length,
          itemsByLocation: Object.entries(locationIdCounts).map(([locationId, count]) => ({
            locationId: Number(locationId),
            location: locationMap.get(Number(locationId)) ?? "Unknown",
            count,
          })),
        },
      };
    },

    locations: async () => {
      const locations = await ItemManager.getAllLocations();
      return locations.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
      }));
    },
  },

  Mutation: {
    createItem: async (
      _parent: unknown,
      args: { input: { name: string; weight: string; subtype?: string; amount?: number; locationId?: number; minimum?: number } },
      context: GraphQLContext,
    ) => {
      if (!context.user) {
        throw new Error("Unauthorized");
      }

      const itemData = {
        name: args.input.name,
        weight: args.input.weight,
        subtype: args.input.subtype ?? null,
        amount: args.input.amount ?? 0,
        locationId: args.input.locationId ?? null,
        minimum: args.input.minimum ?? 0,
      };

      const result = await ItemManager.createItem(itemData, context.user.id);
      if (ItemError.isSameError(result)) {
        throw new Error((result as ItemError).message);
      }
      return result;
    },

    updateItem: async (
      _parent: unknown,
      args: { id: number; input: { name?: string; weight?: string; subtype?: string; amount?: number; locationId?: number; minimum?: number } },
      context: GraphQLContext,
    ) => {
      if (!context.user) {
        throw new Error("Unauthorized");
      }

      const result = await ItemManager.updateItem(args.id, args.input, context.user.id);
      if (ItemError.isSameError(result)) {
        throw new Error((result as ItemError).message);
      }
      return result;
    },

    deleteItem: async (_parent: unknown, args: { id: number }, context: GraphQLContext) => {
      if (!context.user) {
        throw new Error("Unauthorized");
      }

      const result = await ItemManager.deleteItem(args.id, context.user.id);
      if (ItemError.isSameError(result)) {
        throw new Error((result as ItemError).message);
      }
      return true;
    },

    createShoppingItem: async (_parent: unknown, args: { input: { itemId: number; amount?: number } }, context: GraphQLContext) => {
      if (!context.user) {
        throw new Error("Unauthorized");
      }

      const shoppingItemData = {
        itemId: args.input.itemId,
        amount: args.input.amount ?? 1,
      };

      const result = await ShoppingItemManager.createShoppingItem(shoppingItemData, context.user.id);
      if (ShoppingItemError.isSameError(result)) {
        throw new Error((result as ShoppingItemError).message);
      }

      const fullItem = await ShoppingItemManager.getShoppingItem(result.id);
      if (ShoppingItemError.isSameError(fullItem)) {
        return result;
      }
      return fullItem;
    },

    updateShoppingItem: async (_parent: unknown, args: { id: number; input: { amount?: number; itemId?: number } }, context: GraphQLContext) => {
      if (!context.user) {
        throw new Error("Unauthorized");
      }

      const result = await ShoppingItemManager.updateShoppingItem(args.id, args.input, context.user.id);
      if (ShoppingItemError.isSameError(result)) {
        throw new Error((result as ShoppingItemError).message);
      }

      const fullItem = await ShoppingItemManager.getShoppingItem(result.id);
      if (ShoppingItemError.isSameError(fullItem)) {
        return result;
      }
      return fullItem;
    },

    deleteShoppingItem: async (_parent: unknown, args: { id: number }, context: GraphQLContext) => {
      if (!context.user) {
        throw new Error("Unauthorized");
      }

      const result = await ShoppingItemManager.deleteShoppingItem(args.id, context.user.id);
      if (ShoppingItemError.isSameError(result)) {
        throw new Error((result as ShoppingItemError).message);
      }
      return true;
    },
  },

  ShoppingItem: {
    item: async (parent: { itemId: number }) => {
      const item = await ItemManager.getItem(parent.itemId);
      if (ItemError.isSameError(item)) {
        return null;
      }
      return item;
    },
  },

  Item: {
    location: async (parent: Items) => {
      if (parent.locationId === null) return null;
      const location = await ItemManager.getLocationById(parent.locationId);
      return location?.name ?? null;
    },
  },
};
