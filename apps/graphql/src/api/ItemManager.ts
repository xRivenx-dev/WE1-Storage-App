import { and, asc, count, desc, eq, gt, gte, inArray, like, lte, or, type SQL } from "drizzle-orm";
import { db, type Items, type Locations, Schema, type User } from "../db";
import { isUniqueConstraintError } from "../db/errors";
import { createAuditLogEntry } from "../lib/monitoring";
import { isErrorOfType } from "../lib/utils";

enum ItemGetErrorCodes {
  Default,
  DoesntExists,
  AlreadyExists,
  CouldNotCreate,
  CouldNotDelete,
  CouldNotUpdate,
}
export class ItemError extends Error {
  override message: string = "Could not get item.";
  public static codes = ItemGetErrorCodes;
  code: ItemGetErrorCodes = ItemGetErrorCodes.Default;

  constructor(message?: string, code?: ItemGetErrorCodes) {
    super(message);
    if (code) this.code = code;
  }

  public static isSameError = (error: unknown) => isErrorOfType(error, ItemError);
}

type Sort = {
  sortBy: keyof Items;
  sortOrder: "asc" | "desc";
};

async function getAllItems(sort: Partial<Sort> = {}): Promise<Items[]> {
  const sortBy = sort.sortBy ?? "name";
  const sortOrder = sort.sortOrder ?? "asc";

  const sortColumn = Schema.items[sortBy];
  const orderFunc = sortOrder === "desc" ? desc : asc;

  return db.select().from(Schema.items).orderBy(orderFunc(sortColumn));
}

type Search = {
  searchString: string;
  searchIn: (keyof Items)[];
};
type Range = {
  col: keyof Items;
  min?: number;
  max?: number;
};

type Pagination = {
  page: number;
  limit: number;
};

type Facets = {
  locations: { value: string; count: number }[];
  stockStatus: { value: "low" | "out" | "ok"; count: number }[];
  totalCount: number;
};

type Filters = {
  search: Search;
  ranges: Range[];
  locationIds: number[];
  stockStatus?: "low" | "out" | "ok";
};

type PaginatedResult = {
  items: Items[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
  facets: Facets;
};

function buildStockStatusCondition(status: "low" | "out" | "ok"): SQL {
  switch (status) {
    case "out":
      return eq(Schema.items.amount, 0);
    case "low":
      return and(gt(Schema.items.amount, 0), lte(Schema.items.amount, Schema.items.minimum))!;
    case "ok":
      return gt(Schema.items.amount, Schema.items.minimum);
  }
}

function buildFilterConditions(filters: Filters): SQL[] {
  const conditions: SQL[] = [];

  if (filters.search.searchString) {
    const searchConditions = filters.search.searchIn.map((col) => like(Schema.items[col], `%${filters.search.searchString}%`));
    if (searchConditions.length > 0) {
      const searchOr = or(...searchConditions);
      if (searchOr) conditions.push(searchOr);
    }
  }

  if (filters.locationIds.length > 0) {
    conditions.push(inArray(Schema.items.locationId, filters.locationIds));
  }

  for (const range of filters.ranges) {
    const rangeConditions: SQL[] = [];
    if (range.min !== undefined) {
      rangeConditions.push(gte(Schema.items[range.col], range.min));
    }
    if (range.max !== undefined) {
      rangeConditions.push(lte(Schema.items[range.col], range.max));
    }
    if (rangeConditions.length > 0) {
      const rangeAnd = and(...rangeConditions);
      if (rangeAnd) conditions.push(rangeAnd);
    }
  }

  if (filters.stockStatus) {
    conditions.push(buildStockStatusCondition(filters.stockStatus));
  }

  return conditions;
}

async function computeFacets(baseFilters: Filters): Promise<Facets> {
  const filtersWithoutLocation = { ...baseFilters, locationIds: [] };
  const filtersWithoutStock = { ...baseFilters, stockStatus: undefined };

  const locationConditions = buildFilterConditions(filtersWithoutLocation);
  const stockConditions = buildFilterConditions(filtersWithoutStock);
  const allConditions = buildFilterConditions(baseFilters);

  // Join items with locations to get location names for facets
  const locationQuery = db
    .select({
      locationId: Schema.items.locationId,
      locationName: Schema.locations.name,
      count: count(),
    })
    .from(Schema.items)
    .leftJoin(Schema.locations, eq(Schema.items.locationId, Schema.locations.id))
    .groupBy(Schema.items.locationId, Schema.locations.name);

  const locationFacets = locationConditions.length > 0 ? await locationQuery.where(and(...locationConditions)) : await locationQuery;

  const stockStatusFacets: { value: "low" | "out" | "ok"; count: number }[] = [];
  for (const status of ["out", "low", "ok"] as const) {
    const statusCondition = buildStockStatusCondition(status);
    const combinedConditions = [...stockConditions, statusCondition];
    const result = await db
      .select({ count: count() })
      .from(Schema.items)
      .where(and(...combinedConditions));
    stockStatusFacets.push({ value: status, count: result[0]?.count ?? 0 });
  }

  const totalQuery = db.select({ count: count() }).from(Schema.items);
  const totalResult = allConditions.length > 0 ? await totalQuery.where(and(...allConditions)) : await totalQuery;

  return {
    locations: locationFacets.filter((l) => l.locationName !== null).map((l) => ({ value: l.locationName!, count: l.count })),
    stockStatus: stockStatusFacets,
    totalCount: totalResult[0]?.count ?? 0,
  };
}

async function getAllItemsFiltered(filters: Filters, sort: Partial<Sort> = {}, pagination?: Pagination): Promise<PaginatedResult> {
  const sortBy = sort.sortBy ?? "name";
  const sortOrder = sort.sortOrder ?? "asc";
  const page = pagination?.page ?? 1;
  const limit = pagination?.limit ?? 20;

  const conditions = buildFilterConditions(filters);
  const facets = await computeFacets(filters);

  const sortColumn = Schema.items[sortBy];
  const orderFunc = sortOrder === "desc" ? desc : asc;

  const offset = (page - 1) * limit;

  const query = db.select().from(Schema.items);

  const items =
    conditions.length > 0
      ? await query
          .where(and(...conditions))
          .orderBy(orderFunc(sortColumn))
          .limit(limit)
          .offset(offset)
      : await query.orderBy(orderFunc(sortColumn)).limit(limit).offset(offset);

  return {
    items,
    pagination: {
      page,
      limit,
      totalItems: facets.totalCount,
      totalPages: Math.ceil(facets.totalCount / limit),
    },
    facets,
  };
}

async function getItem(itemId: Items["id"]): Promise<Items | ItemError> {
  const items = await db.select().from(Schema.items).where(eq(Schema.items.id, itemId));

  if (items.length === 0 || !items) {
    return new ItemError("Could not get item.", ItemGetErrorCodes.DoesntExists);
  }

  return items[0] as Items;
}

async function createItem(itemData: Omit<Items, "id">, userId: User["id"]): Promise<Items | ItemError> {
  try {
    const newItems = await db.insert(Schema.items).values(itemData).returning();
    if (newItems.length !== 1) {
      return new ItemError("");
    }

    const newItem = newItems[0] as Items;
    createAuditLogEntry({
      action: "CREATE",
      userId,
      recordId: newItem.id,
      tableName: "items",
      newValue: newItem,
    });

    return newItem;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return new ItemError("Item already exists!", ItemError.codes.AlreadyExists);
    }

    return new ItemError("Error when creating item.");
  }
}

async function updateItem(itemId: Items["id"], updateData: Partial<Omit<Items, "id">>, userId: User["id"]): Promise<Items | ItemError> {
  const oldItems = await db.select().from(Schema.items).where(eq(Schema.items.id, itemId));

  if (!oldItems || oldItems.length !== 1) {
    return new ItemError("Item doesnt exists", ItemError.codes.DoesntExists);
  }
  const oldItem = oldItems[0] as Items;

  const updatedItems = await db.update(Schema.items).set(updateData).where(eq(Schema.items.id, itemId)).returning();

  if (!updatedItems || updatedItems.length !== 1) {
    return new ItemError("Could not update item", ItemError.codes.CouldNotUpdate);
  }

  const updatedItem = updatedItems[0] as Items;

  createAuditLogEntry({
    action: "UPDATE",
    userId,
    recordId: updatedItem.id,
    tableName: "items",
    oldValue: oldItem,
    newValue: updatedItem,
  });

  return updatedItem;
}

async function deleteItem(itemId: Items["id"], userId: User["id"]): Promise<ItemError | true> {
  const [item] = await db.select().from(Schema.items).where(eq(Schema.items.id, itemId));

  if (!item) {
    return new ItemError("Item doesnt exist", ItemError.codes.DoesntExists);
  }

  try {
    await db.delete(Schema.items).where(eq(Schema.items.id, itemId));
    createAuditLogEntry({
      action: "DELETE",
      userId,
      recordId: item.id,
      tableName: "items",
      oldValue: item,
    });

    return true;
  } catch (error) {
    return new ItemError("Error deleting item", ItemError.codes.CouldNotDelete);
  }
}

async function getLocationByName(name: string): Promise<Locations | null> {
  const [location] = await db.select().from(Schema.locations).where(eq(Schema.locations.name, name));
  return location ?? null;
}

async function getLocationById(id: number): Promise<Locations | null> {
  const [location] = await db.select().from(Schema.locations).where(eq(Schema.locations.id, id));
  return location ?? null;
}

async function getOrCreateLocation(name: string): Promise<Locations> {
  const existing = await getLocationByName(name);
  if (existing) return existing;

  const [created] = await db.insert(Schema.locations).values({ name }).returning();
  return created as Locations;
}

async function getAllLocations(): Promise<Locations[]> {
  return db.select().from(Schema.locations).orderBy(asc(Schema.locations.name));
}

async function getItemWithLocation(itemId: Items["id"]): Promise<(Items & { location: Locations | null }) | ItemError> {
  const result = await db
    .select({
      item: Schema.items,
      location: Schema.locations,
    })
    .from(Schema.items)
    .leftJoin(Schema.locations, eq(Schema.items.locationId, Schema.locations.id))
    .where(eq(Schema.items.id, itemId));

  if (result.length === 0) {
    return new ItemError("Could not get item.", ItemGetErrorCodes.DoesntExists);
  }

  return {
    ...result[0].item,
    location: result[0].location,
  };
}

export default {
  getItem,
  getItemWithLocation,
  getAllItems,
  getAllItemsFiltered,
  updateItem,
  createItem,
  deleteItem,
  getLocationByName,
  getLocationById,
  getOrCreateLocation,
  getAllLocations,
};
