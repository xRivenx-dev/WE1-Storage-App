import { asc, desc, eq, like } from "drizzle-orm";
import { isErrorOfType } from "../lib/utils";
import { db } from "../db";
import { isUniqueConstraintError, Schema, type ShoppingItems, type User } from "@storage/database";
import { createAuditLogEntry } from "../lib/monitoring/audit";

enum ShoppingItemErrorCodes {
  Default,
  DoesntExists,
  AlreadyExists,
  CouldNotUpdate,
  CouldNotDelete,
}
export class ShoppingItemError extends Error {
  override message: string = "Could not get shopping list item.";
  public static codes = ShoppingItemErrorCodes;
  code: ShoppingItemErrorCodes = ShoppingItemErrorCodes.Default;

  constructor(message?: string, code?: ShoppingItemErrorCodes) {
    super(message);
    if (code) this.code = code;
  }

  public static isSameError = (error: unknown) => isErrorOfType(error, ShoppingItemError);
}

export type ShoppingItemWithDetails = {
  id: number;
  amount: number;
  itemId: number;
  itemName: string;
  itemAmount: number;
};

async function getAllShoppingItems(
  search?: string,
  sortBy: "itemName" | "amount" | "itemAmount" = "itemName",
  sortOrder: "asc" | "desc" = "asc",
): Promise<ShoppingItemWithDetails[]> {
  let query = db
    .select({
      id: Schema.shoppingItems.id,
      amount: Schema.shoppingItems.amount,
      itemId: Schema.shoppingItems.itemId,
      itemName: Schema.items.name,
      itemAmount: Schema.items.amount,
    })
    .from(Schema.shoppingItems)
    .innerJoin(Schema.items, eq(Schema.shoppingItems.itemId, Schema.items.id));

  if (search) {
    query = query.where(like(Schema.items.name, `%${search}%`)) as any;
  }

  const sortColumn = sortBy === "amount" ? Schema.shoppingItems.amount : sortBy === "itemAmount" ? Schema.items.amount : Schema.items.name;

  const orderFunc = sortOrder === "desc" ? desc : asc;

  return query.orderBy(orderFunc(sortColumn));
}

async function getShoppingItem(id: ShoppingItems["id"]): Promise<ShoppingItems | ShoppingItemError> {
  const shoppingItems = await db.select().from(Schema.shoppingItems).where(eq(Schema.shoppingItems.id, id));

  if (shoppingItems?.length === 0) {
    return new ShoppingItemError("Could not get shopping item.", ShoppingItemError.codes.DoesntExists);
  }

  return shoppingItems[0] as ShoppingItems;
}

async function createShoppingItem(shoppingItemData: Omit<ShoppingItems, "id">, userId: User["id"]): Promise<ShoppingItems | ShoppingItemError> {
  try {
    const newShoppingItems = await db.insert(Schema.shoppingItems).values(shoppingItemData).returning();
    if (newShoppingItems.length !== 1) {
      return new ShoppingItemError("Could not create shopping item.");
    }

    const newShoppingItem = newShoppingItems[0] as ShoppingItems;
    createAuditLogEntry({
      action: "CREATE",
      userId,
      recordId: newShoppingItem.id,
      tableName: "shopping-list",
      newValue: newShoppingItem,
    });

    return newShoppingItem;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return new ShoppingItemError("Shopping item already exists!", ShoppingItemError.codes.AlreadyExists);
    }

    return new ShoppingItemError("Error when creating shopping item.");
  }
}

async function updateShoppingItem(
  shoppingItemId: ShoppingItems["id"],
  updateData: Partial<Omit<ShoppingItems, "id">>,
  userId: User["id"],
): Promise<ShoppingItems | ShoppingItemError> {
  const oldShoppingItems = await db.select().from(Schema.shoppingItems).where(eq(Schema.shoppingItems.id, shoppingItemId));

  if (oldShoppingItems?.length !== 1) {
    return new ShoppingItemError("Shopping item doesnt exists", ShoppingItemError.codes.DoesntExists);
  }

  const oldShoppingItem = oldShoppingItems[0] as ShoppingItems;

  const updatedShoppingItems = await db.update(Schema.shoppingItems).set(updateData).where(eq(Schema.shoppingItems.id, shoppingItemId)).returning();

  if (updatedShoppingItems?.length !== 1) {
    return new ShoppingItemError("Could not update shopping item", ShoppingItemError.codes.CouldNotUpdate);
  }

  const updatedShoppingItem = updatedShoppingItems[0] as ShoppingItems;

  createAuditLogEntry({
    action: "UPDATE",
    userId,
    recordId: updatedShoppingItem.id,
    tableName: "shopping-list",
    oldValue: oldShoppingItem,
    newValue: updatedShoppingItem,
  });

  return updatedShoppingItem;
}

async function deleteShoppingItem(shoppingItemId: ShoppingItems["id"], userId: User["id"]): Promise<ShoppingItemError | true> {
  const [shoppingItem] = await db.select().from(Schema.shoppingItems).where(eq(Schema.shoppingItems.id, shoppingItemId));

  if (!shoppingItem) {
    return new ShoppingItemError("Shopping item doesnt exist", ShoppingItemError.codes.DoesntExists);
  }

  try {
    await db.delete(Schema.items).where(eq(Schema.items.id, shoppingItemId));
    createAuditLogEntry({
      action: "DELETE",
      userId,
      recordId: shoppingItem.id,
      tableName: "shopping-list",
      oldValue: shoppingItem,
    });

    return true;
  } catch (_error) {
    return new ShoppingItemError("Error deleting shopping item", ShoppingItemError.codes.CouldNotDelete);
  }
}

export default { getShoppingItem, getAllShoppingItems, updateShoppingItem, createShoppingItem, deleteShoppingItem };
