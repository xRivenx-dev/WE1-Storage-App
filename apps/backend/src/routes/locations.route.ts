import { createRoute, z } from "@hono/zod-openapi";
import { createSchemaFactory } from "drizzle-zod";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";
import LocationManager, { LocationError } from "../api/LocationManager";
import { bearerMiddleware } from "../lib/auth";
import { createOpenApiRoute } from "../lib/createApp";
import { Schema } from "@storage/database";

const app = createOpenApiRoute();

const { createSelectSchema } = createSchemaFactory({ zodInstance: z });

const LocationSchema = createSelectSchema(Schema.locations, {
  id: (schema) => schema.openapi({ example: 1 }),
  name: (schema) => schema.openapi({ example: "Fridge" }),
  description: (schema) => schema.openapi({ example: "Main refrigerator in kitchen" }),
}).openapi("Location");

const CreateLocationSchema = LocationSchema.omit({ id: true, createdAt: true });
const UpdateLocationSchema = CreateLocationSchema.partial();

const routes = {
  getAll: createRoute({
    method: "get",
    path: "/",
    tags: ["locations"],
    summary: "Get all locations",
    description: "Retrieves a list of all storage locations.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          locations: z.array(LocationSchema),
        }),
        "List of all locations",
      ),
    },
  }),
  getById: createRoute({
    method: "get",
    path: "/{id}",
    tags: ["locations"],
    summary: "Get location by ID",
    description: "Retrieves a specific location by its ID.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      params: z.object({
        id: z.string().openapi({ example: "1" }),
      }),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(LocationSchema, "Location details"),
      [HttpStatusCodes.NOT_FOUND]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Location not found." }),
        }),
        "Location not found",
      ),
    },
  }),
  create: createRoute({
    method: "post",
    path: "/",
    tags: ["locations"],
    summary: "Create a new location",
    description: "Creates a new storage location.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      body: jsonContent(CreateLocationSchema, "New location data"),
    },
    responses: {
      [HttpStatusCodes.CREATED]: jsonContent(LocationSchema, "Location created successfully"),
      [HttpStatusCodes.CONFLICT]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Location already exists." }),
        }),
        "Location with this name already exists",
      ),
      [HttpStatusCodes.INTERNAL_SERVER_ERROR]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "" }),
        }),
        "Could not create location",
      ),
    },
  }),
  update: createRoute({
    method: "put",
    path: "/{id}",
    tags: ["locations"],
    summary: "Update a location",
    description: "Updates an existing location.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      params: z.object({
        id: z.string().openapi({ example: "1" }),
      }),
      body: jsonContent(UpdateLocationSchema, "Updated location data"),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(LocationSchema, "Location updated successfully"),
      [HttpStatusCodes.NOT_FOUND]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Location not found." }),
        }),
        "Location not found",
      ),
      [HttpStatusCodes.CONFLICT]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Location name already exists." }),
        }),
        "Location name already in use",
      ),
      [HttpStatusCodes.INTERNAL_SERVER_ERROR]: jsonContent(
        z.object({ message: z.string().openapi({ example: "Could not update location." }) }),
        "Could not update location",
      ),
    },
  }),
  delete: createRoute({
    method: "delete",
    path: "/{id}",
    tags: ["locations"],
    summary: "Delete a location",
    description: "Deletes a location. Cannot delete if items are using this location.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      params: z.object({
        id: z.string().openapi({ example: "1" }),
      }),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Location deleted successfully." }),
        }),
        "Location deleted",
      ),
      [HttpStatusCodes.NOT_FOUND]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Location not found." }),
        }),
        "Location not found",
      ),
      [HttpStatusCodes.CONFLICT]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Cannot delete location. 5 item(s) are using this location." }),
        }),
        "Location is in use",
      ),
      [HttpStatusCodes.INTERNAL_SERVER_ERROR]: jsonContent(
        z.object({ message: z.string().openapi({ example: "Could not delete location." }) }),
        "Could not delete location",
      ),
    },
  }),
};

app.openapi(routes.getAll, async (c) => {
  const locations = await LocationManager.getAllLocations();
  return c.json({ locations }, 200);
});

app.openapi(routes.getById, async (c) => {
  const { id } = c.req.valid("param");
  const locationId = parseInt(id, 10);

  const location = await LocationManager.getLocationById(locationId);

  if (LocationError.isSameError(location)) {
    return c.json({ message: location.message }, 404);
  }

  return c.json(location, 200);
});

app.openapi(routes.create, async (c) => {
  const data = c.req.valid("json");

  const location = await LocationManager.createLocation(data);

  if (LocationError.isSameError(location)) {
    switch (location.code) {
      case LocationError.codes.AlreadyExists:
        return c.json({ message: location.message }, 409);

      case LocationError.codes.CouldNotCreate:
      default:
        return c.json({ message: location.message }, 500);
    }
  } else {
    return c.json(location, 201);
  }
});

app.openapi(routes.update, async (c) => {
  const { id } = c.req.valid("param");
  const locationId = parseInt(id, 10);
  const data = c.req.valid("json");

  const location = await LocationManager.updateLocation(locationId, data);

  if (LocationError.isSameError(location)) {
    switch (location.code) {
      case LocationError.codes.DoesntExists:
        return c.json({ message: location.message }, 404);
      case LocationError.codes.AlreadyExists:
        return c.json({ message: location.message }, 409);

      case LocationError.codes.CouldNotUpdate:
      default:
        return c.json({ message: location.message }, 500);
    }
  } else {
    return c.json(location, 200);
  }
});

app.openapi(routes.delete, async (c) => {
  const { id } = c.req.valid("param");
  const locationId = parseInt(id, 10);

  const result = await LocationManager.deleteLocation(locationId);

  if (LocationError.isSameError(result)) {
    switch (result.code) {
      case LocationError.codes.DoesntExists:
        return c.json({ message: result.message }, 404);
      case LocationError.codes.InUse:
        return c.json({ message: result.message }, 409);

      case LocationError.codes.CouldNotDelete:
      default:
        return c.json({ message: result.message }, 500);
    }
  } else {
    return c.json({ message: "Location deleted successfully." }, 200);
  }
});

export default app;
