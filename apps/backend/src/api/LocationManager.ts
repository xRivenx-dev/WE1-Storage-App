import { eq } from "drizzle-orm";
import { isErrorOfType } from "../lib/utils";
import { isUniqueConstraintError, Schema, type Locations } from "@storage/database";
import { db } from "../db";

enum LocationErrorCodes {
  Default,
  DoesntExists,
  AlreadyExists,
  CouldNotCreate,
  CouldNotDelete,
  CouldNotUpdate,
  InUse,
}

export class LocationError extends Error {
  override message: string = "Could not process location.";
  public static codes = LocationErrorCodes;
  code: LocationErrorCodes = LocationErrorCodes.Default;

  constructor(message?: string, code?: LocationErrorCodes) {
    super(message);
    if (code) this.code = code;
  }

  public static isSameError = (error: unknown) => isErrorOfType(error, LocationError);
}

async function getAllLocations(): Promise<Locations[]> {
  return db.select().from(Schema.locations).orderBy(Schema.locations.name);
}

async function getLocationById(id: number): Promise<Locations | LocationError> {
  const [location] = await db.select().from(Schema.locations).where(eq(Schema.locations.id, id));

  if (!location) {
    return new LocationError("Location not found.", LocationErrorCodes.DoesntExists);
  }

  return location;
}

async function createLocation(data: { name: string; description: string | null }): Promise<Locations | LocationError> {
  try {
    const [location] = await db.insert(Schema.locations).values(data).returning();
    return location!;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return new LocationError("Location already exists.", LocationErrorCodes.AlreadyExists);
    }
    return new LocationError("Could not create location.", LocationErrorCodes.CouldNotCreate);
  }
}

async function updateLocation(id: number, data: { name?: string | undefined; description?: string | undefined | null }): Promise<Locations | LocationError> {
  try {
    const [updated] = await db.update(Schema.locations).set(data).where(eq(Schema.locations.id, id)).returning();

    if (!updated) {
      return new LocationError("Location not found.", LocationErrorCodes.DoesntExists);
    }

    return updated;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return new LocationError("Location name already exists.", LocationErrorCodes.AlreadyExists);
    }
    return new LocationError("Could not update location.", LocationErrorCodes.CouldNotUpdate);
  }
}

async function deleteLocation(id: number): Promise<true | LocationError> {
  const [itemsCount] = await db
    .select({ count: db.$count(Schema.items.id) })
    .from(Schema.items)
    .where(eq(Schema.items.locationId, id));

  if (itemsCount && itemsCount.count > 0) {
    return new LocationError(`Cannot delete location. ${itemsCount.count} item(s) are using this location.`, LocationErrorCodes.InUse);
  }

  const result = await db.delete(Schema.locations).where(eq(Schema.locations.id, id)).returning();

  if (result.length === 0) {
    return new LocationError("Location not found.", LocationErrorCodes.DoesntExists);
  }

  return true;
}

export default {
  getAllLocations,
  getLocationById,
  createLocation,
  updateLocation,
  deleteLocation,
  LocationError,
};
