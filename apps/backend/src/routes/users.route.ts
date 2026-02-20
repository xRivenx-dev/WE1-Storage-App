import { createRoute, z } from "@hono/zod-openapi";
import { count, eq } from "drizzle-orm";
import { createSchemaFactory } from "drizzle-zod";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";
import UserManager, { UserCreateError } from "../api/UserManager";
import { db } from "../db";
import { adminOnlyMiddleware, bearerMiddleware } from "../lib/auth";
import { createOpenApiRoute } from "../lib/createApp";
import { OAuthProviders, Schema, type OAuthProvider } from "@storage/database";
import { getOrCreateSettings } from "./settings.route";

const { createSelectSchema } = createSchemaFactory({ zodInstance: z });

const UserSchema = createSelectSchema(Schema.users, {
  id: (schema) => schema.openapi({ example: 1 }),
  name: (schema) => schema.openapi({ example: "Max Musterman" }),
  email: (schema) => schema.openapi({ example: "max.musterman@example.com" }),
  password: (schema) => schema.openapi({ example: "Secure!Password" }),
}).openapi("User");

const OAuthProviderEnum = z.enum(OAuthProviders).openapi("OauthProvider");

const UserCreateSchema = UserSchema.omit({ id: true, role: true });
const PublicUserSchema = UserSchema.omit({ password: true })
  .extend({
    oauthProviders: z.array(OAuthProviderEnum).openapi({ example: ["github"] }),
  })
  .openapi("PublicUser");

const UserSettingsSchema = z
  .object({
    lowStockNotify: z.boolean(),
    emailNotify: z.boolean(),
  })
  .openapi("UserSettings");

const routes = {
  listUsers: createRoute({
    method: "get",
    path: "/",
    tags: ["users"],
    summary: "List all users",
    description: "Returns a list of all users (admin only).",
    security: [{ bearerAuth: [] }],
    middleware: [bearerMiddleware, adminOnlyMiddleware],
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          users: z.array(PublicUserSchema),
        }),
        "List of all users",
      ),
    },
  }),
  deleteUser: createRoute({
    method: "delete",
    path: "/{id}",
    tags: ["users"],
    summary: "Delete a user",
    description: "Deletes a user by ID (admin only). Cannot delete yourself.",
    security: [{ bearerAuth: [] }],
    middleware: [bearerMiddleware, adminOnlyMiddleware],
    request: {
      params: z.object({
        id: z.string().openapi({ example: "1" }),
      }),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "User deleted." }),
        }),
        "User deleted successfully",
      ),
      [HttpStatusCodes.BAD_REQUEST]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Cannot delete yourself." }),
        }),
        "Invalid operation",
      ),
      [HttpStatusCodes.NOT_FOUND]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "User not found." }),
        }),
        "User not found",
      ),
    },
  }),
  resetPassword: createRoute({
    method: "post",
    path: "/{id}/reset-password",
    tags: ["users"],
    summary: "Reset a user's password",
    description: "Resets a user's password to a new value (admin only).",
    security: [{ bearerAuth: [] }],
    middleware: [bearerMiddleware, adminOnlyMiddleware],
    request: {
      params: z.object({
        id: z.string().openapi({ example: "1" }),
      }),
      body: jsonContent(
        z.object({
          newPassword: z.string().min(8).openapi({ example: "NewSecure!Password" }),
        }),
        "New password",
      ),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Password reset successfully." }),
        }),
        "Password reset successful",
      ),
      [HttpStatusCodes.NOT_FOUND]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "User not found." }),
        }),
        "User not found",
      ),
    },
  }),
  createUser: createRoute({
    method: "post",
    path: "/",
    tags: ["users"],
    summary: "Create a new user",
    description: "Creates a new user with the provided name, email, and password.",
    // security: [{ bearerAuth: [] }],
    // middleware: [bearerMiddleware, adminOnlyMiddleware],
    request: {
      body: jsonContent(UserCreateSchema, "Create a new user"),
    },
    responses: {
      [HttpStatusCodes.CREATED]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "User created." }),
        }),
        "User created successful",
      ),
      [HttpStatusCodes.FORBIDDEN]: jsonContent(z.object({ message: z.string().openapi({ example: "Signup disabled!" }) }), "Signup is disabled."),
      [HttpStatusCodes.BAD_REQUEST]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Missing Password." }),
        }),
        "User provided malformed input",
      ),
      [HttpStatusCodes.CONFLICT]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "User already exists." }),
        }),
        "User provided info for a already existing User",
      ),
      [HttpStatusCodes.INTERNAL_SERVER_ERROR]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Could not create User." }),
        }),
        "User could could be created.",
      ),
    },
  }),
  getSettings: createRoute({
    method: "get",
    path: "/settings",
    tags: ["users"],
    summary: "Get current user notification settings",
    description: "Returns the notification preferences for the authenticated user.",
    security: [{ bearerAuth: [] }],
    middleware: [bearerMiddleware],
    responses: {
      [HttpStatusCodes.OK]: jsonContent(UserSettingsSchema, "User notification settings"),
      [HttpStatusCodes.NOT_FOUND]: jsonContent(z.object({ message: z.string().openapi({ example: "User not found." }) }), "User not found message"),
    },
  }),
  updateSettings: createRoute({
    method: "put",
    path: "/settings",
    tags: ["users"],
    summary: "Update user notification settings",
    description: "Updates notification preferences for the authenticated user.",
    security: [{ bearerAuth: [] }],
    middleware: [bearerMiddleware],
    request: {
      body: jsonContent(UserSettingsSchema, "Updated notification settings"),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          message: z.string().openapi({ example: "Settings updated successfully." }),
          settings: UserSettingsSchema,
        }),
        "Settings updated successfully",
      ),
    },
  }),
  isFirstUser: createRoute({
    method: "get",
    path: "/first-user",
    tags: ["users"],
    summary: "Is this the first user",
    description: "Returns boolean if current user is first / only one",
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          isFirstUser: z.boolean(),
        }),
        "Is first user",
      ),
    },
  }),
};

const app = createOpenApiRoute();

app.openapi(routes.listUsers, async (c) => {
  const allUsers = await db.select().from(Schema.users);
  const oauthAccounts = await db.select().from(Schema.oauthAccounts);

  const oauthByUserId = new Map<number, OAuthProvider[]>();
  for (const account of oauthAccounts) {
    const providers = oauthByUserId.get(account.userId) || [];
    providers.push(account.provider);
    oauthByUserId.set(account.userId, providers);
  }

  const publicUsers = allUsers.map((user) => ({
    ...UserManager.clean(user),
    oauthProviders: oauthByUserId.get(user.id) || [],
    lowStockNotify: user.lowStockNotify,
    emailNotify: user.emailNotify,
  }));
  return c.json({ users: publicUsers }, 200);
});

// Delete a user (admin only)
app.openapi(routes.deleteUser, async (c) => {
  const { id } = c.req.valid("param");
  const userId = parseInt(id, 10);
  const currentUser = c.get("jwtPayload");

  if (currentUser.id === userId) {
    return c.json({ message: "Cannot delete yourself." }, 400);
  }

  const user = await UserManager.getUserFromId(userId);
  if (!user) {
    return c.json({ message: "User not found." }, 404);
  }

  await db.delete(Schema.users).where(eq(Schema.users.id, userId));

  return c.json({ message: "User deleted." }, 200);
});

// Reset a user's password (admin only)
app.openapi(routes.resetPassword, async (c) => {
  const { id } = c.req.valid("param");
  const { newPassword } = c.req.valid("json");
  const userId = parseInt(id, 10);

  const user = await UserManager.getUserFromId(userId);
  if (!user) {
    return c.json({ message: "User not found." }, 404);
  }

  const hashedPassword = await UserManager.hashPassword(newPassword);
  await db.update(Schema.users).set({ password: hashedPassword }).where(eq(Schema.users.id, userId));

  return c.json({ message: "Password reset successfully." }, 200);
});

app.openapi(
  routes.createUser,
  async (c) => {
    const { name, email, password } = c.req.valid("json");

    const settings = await getOrCreateSettings();
    if (settings.signupEnabled === false) {
      return c.json(
        {
          message: "Signup disabled!",
        },
        403,
      );
    }

    console.log("Create User", name, email, password);

    const [res] = await db.select({ count: count(Schema.users) }).from(Schema.users);

    const newUser = await UserManager.createUser({ name, email, password, role: res?.count === 0 ? "ADMIN" : "USER" });

    if (UserCreateError.isSameError(newUser)) {
      if (newUser.code === UserCreateError.codes.AlreadyExists) {
        return c.json(
          {
            message: "User already exists.",
          },
          409,
        );
      }
      c.status(500);
      return c.json({ message: "Could not create User." });
    }

    return c.json({ message: "User created." }, 201);
  },
  (result, c) => {
    if (!result.success) {
      return c.json(
        {
          message: "Missing Password.",
        },
        400,
      );
    }
  },
);

app.openapi(routes.getSettings, async (c) => {
  const payload = c.get("jwtPayload");
  const [user] = await db.select().from(Schema.users).where(eq(Schema.users.id, payload.id));

  if (!user) {
    return c.json({ message: "User not found." }, 404);
  }

  return c.json(
    {
      lowStockNotify: user.lowStockNotify,
      emailNotify: user.emailNotify,
    },
    200,
  );
});

app.openapi(routes.updateSettings, async (c) => {
  const payload = c.get("jwtPayload");
  const { lowStockNotify, emailNotify } = c.req.valid("json");

  await db.update(Schema.users).set({ lowStockNotify, emailNotify }).where(eq(Schema.users.id, payload.id));

  return c.json(
    {
      message: "Settings updated successfully.",
      settings: { lowStockNotify, emailNotify },
    },
    200,
  );
});

app.openapi(routes.isFirstUser, async (c) => {
  const [res] = await db.select({ usersCount: count(Schema.users) }).from(Schema.users);

  return c.json({ isFirstUser: (res?.usersCount ?? 1) === 0 }, 200);
});

export default app;
