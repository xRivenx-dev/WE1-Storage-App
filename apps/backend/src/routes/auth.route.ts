import { createRoute, z } from "@hono/zod-openapi";
import { Schema } from "@storage/database";
import { createSchemaFactory } from "drizzle-zod";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";
import UserManager, { LoginError } from "../api/UserManager";
import { bearerMiddleware, JwtRefreshCookieName, tokenLifeTime, type UserPayload } from "../lib/auth";
import { getDurationInSeconds } from "../lib/auth/jwt";
import { isProduction, securityConfig } from "../lib/config/env";
import { createOpenApiRoute } from "../lib/createApp";
import { clearRateLimit, rateLimiters } from "../lib/rateLimit";

export const baseRoute = "/auth";
const app = createOpenApiRoute();

// Apply rate limiting to authentication routes
app.use(rateLimiters.auth);

const { createSelectSchema } = createSchemaFactory({ zodInstance: z });

const UserSchema = createSelectSchema(Schema.users, {
  id: (schema) => schema.openapi({ example: 0 }),
  email: (schema) => schema.openapi({ example: "max.musterman@example.com" }),
  name: (schema) => schema.openapi({ example: "Max Musterman" }),
  role: (schema) => schema.openapi({ example: "USER" }),
}).openapi("User");

const LoginUserSchema = UserSchema.pick({ email: true, password: true }).openapi("Login");
const ProfileUserSchema = UserSchema.omit({ password: true });

const accessToken = z.string().openapi({ example: "accessToken12345" });
const refreshToken = z.string().openapi({ example: "abcde12345" });

const loginOkHeader = z
  .object({
    "Set-Cookie": z.string().openapi({ example: `${JwtRefreshCookieName}=abcde12345; Path=/; HttpOnly` }),
  })
  .openapi("JwtAuthHeader");

const routes = {
  login: createRoute({
    method: "post",
    path: "/",
    tags: ["auth"],
    summary: "Login a user",
    description: "Logs in a user with email and password, returning a JWT token in a cookie and a refresh token in the body.",
    request: {
      body: jsonContent(LoginUserSchema, "Login a user"),
    },
    responses: {
      [HttpStatusCodes.OK]: {
        ...jsonContent(
          z.object({
            message: z.string().openapi({ example: "Logged in successfully." }),
            accessToken: accessToken,
          }),
          "Login successful",
        ),
        headers: loginOkHeader,
      },
      [HttpStatusCodes.BAD_REQUEST]: jsonContent(
        z.object({ message: z.string().openapi({ example: "Password or email wrong." }) }),
        "User provided wrong information.",
      ),
    },
  }),
  logout: createRoute({
    method: "delete",
    path: "/logout",
    tags: ["auth"],
    summary: "Logout a user from a single device",
    description: "Logs out a user by invalidating the provided refresh token and clearing the JWT cookie.",
    security: [{ cookieAuth: [] }],
    // middleware: jwtMiddleware,
    // request: {
    //   body: jsonContent(z.object({ refreshToken }), "Logout a user from a single device"),
    // },
    responses: {
      [HttpStatusCodes.OK]: {
        description: "User logout successful",
      },
      [HttpStatusCodes.BAD_REQUEST]: jsonContent(z.object({ message: z.string().openapi({ example: "Token wrong." }) }), "Token already invalid"),
    },
  }),
  logoutAll: createRoute({
    method: "delete",
    path: "/logout-all",
    tags: ["auth"],
    summary: "Logout a user from all devices",
    description: "Logs out a user from all devices by invalidating all their refresh tokens.",
    middleware: bearerMiddleware,
    security: [{ bearerAuth: [] }],
    responses: {
      [HttpStatusCodes.OK]: {
        description: "User logout successful",
      },
      [HttpStatusCodes.BAD_REQUEST]: jsonContent(z.object({ message: z.string().openapi({ example: "Token wrong." }) }), "Token already invalid"),
    },
  }),
  profile: createRoute({
    method: "get",
    path: "/profile",
    tags: ["auth"],
    summary: "Get user profile",
    description: "Retrieves the profile information of the currently authenticated user.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({ message: z.string().openapi({ example: "Welcome to your private profile!" }), user: ProfileUserSchema }),
        "Show the currently logged in Profile info.",
      ),
      [HttpStatusCodes.BAD_REQUEST]: jsonContent(z.object({ message: z.string().openapi({ example: "Could not find user." }) }), "JWT token invalid"),
    },
  }),
  refresh: createRoute({
    method: "post",
    path: "/refresh",
    summary: "Refresh the access token",
    description: "Allow the user to request an new Access Token",
    tags: ["auth"],
    security: [{ cookieAuth: [] }],
    // Note: No middleware here - we validate the refresh token from cookie in the handler
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({ message: z.string().openapi({ example: "Token refreshed." }), accessToken }),
        "Successful refreshed the Access Token.",
      ),
      [HttpStatusCodes.UNAUTHORIZED]: jsonContent(
        z.object({ message: z.string().openapi({ examples: ["Refresh token is required.", "Invalid refresh token"] }) }),
        "User provided no refresh token",
      ),
    },
  }),
  getOAuthAccounts: createRoute({
    method: "get",
    path: "/oauth-accounts",
    tags: ["auth"],
    summary: "Get linked OAuth accounts",
    description: "Returns a list of OAuth providers linked to the current user's account.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          accounts: z.array(
            z.object({
              provider: z.enum(["github", "google", "authentik"]),
              linkedAt: z.string().openapi({ example: "2024-01-15T10:30:00.000Z" }),
            }),
          ),
        }),
        "List of linked OAuth accounts.",
      ),
    },
  }),
  unlinkOAuthAccount: createRoute({
    method: "delete",
    path: "/oauth-accounts/{provider}",
    tags: ["auth"],
    summary: "Unlink an OAuth account",
    description: "Removes the link between the user's account and the specified OAuth provider.",
    security: [{ bearerAuth: [] }],
    middleware: bearerMiddleware,
    request: {
      params: z.object({
        provider: z.enum(["github", "google", "authentik"]),
      }),
    },
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({ message: z.string().openapi({ example: "OAuth account unlinked successfully." }) }),
        "OAuth account unlinked.",
      ),
      [HttpStatusCodes.NOT_FOUND]: jsonContent(z.object({ message: z.string().openapi({ example: "OAuth account not found." }) }), "OAuth account not linked."),
      [HttpStatusCodes.BAD_REQUEST]: jsonContent(
        z.object({ message: z.string().openapi({ example: "Cannot unlink the only authentication method." }) }),
        "Cannot unlink the only auth method.",
      ),
    },
  }),
  // validateInvite: createRoute({
  //   method: "get",
  //   path: "/invite/{token}",
  //   tags: ["auth"],
  //   summary: "Validate an invite token",
  //   description: "Checks if an invite token is valid and returns invite details.",
  //   request: {
  //     params: z.object({
  //       token: z.string().openapi({ example: "abc123-def456-ghi789" }),
  //     }),
  //   },
  //   responses: {
  //     [HttpStatusCodes.OK]: jsonContent(
  //       z.object({
  //         valid: z.boolean().openapi({ example: true }),
  //         email: z.email().optional().openapi({ example: "user@example.com" }),
  //       }),
  //       "Invite is valid",
  //     ),
  //     [HttpStatusCodes.BAD_REQUEST]: jsonContent(z.object({ message: z.string().openapi({ example: "Invite expired." }) }), "Invite is invalid"),
  //   },
  // }),
  // signupWithInvite: createRoute({
  //   method: "post",
  //   path: "/invite/:token/signup",
  //   tags: ["auth"],
  //   summary: "Sign up with an invite token",
  //   description: "Creates a new user account using a valid invite token.",
  //   request: {
  //     params: z.object({
  //       token: z.string().openapi({ example: "abc123-def456-ghi789" }),
  //     }),
  //     body: jsonContent(
  //       z.object({
  //         name: z.string().min(1).openapi({ example: "John Doe" }),
  //         email: z.email().openapi({ example: "john@example.com" }),
  //         password: z.string().min(8).openapi({ example: "SecurePass123!" }),
  //       }),
  //       "User registration data",
  //     ),
  //   },
  //   responses: {
  //     [HttpStatusCodes.CREATED]: {
  //       ...jsonContent(
  //         z.object({
  //           message: z.string().openapi({ example: "Account created successfully." }),
  //           accessToken: accessToken.optional(),
  //         }),
  //         "User created and logged in",
  //       ),
  //       headers: loginOkHeader,
  //     },
  //     [HttpStatusCodes.BAD_REQUEST]: jsonContent(z.object({ message: z.string().openapi({ example: "Invite expired." }) }), "Invalid invite or data"),
  //     [HttpStatusCodes.CONFLICT]: jsonContent(z.object({ message: z.string().openapi({ example: "User already exists." }) }), "User already exists"),
  //     [HttpStatusCodes.INTERNAL_SERVER_ERROR]: jsonContent(z.object({message: z.string().openapi({example: "Could not create user."})}), "User could not be created.")
  //   },
  // }),
};

app.openapi(
  routes.login,
  async (c) => {
    const { email, password } = c.req.valid("json");
    const userAgent = c.req.header("User-Agent");

    const tokens = await UserManager.logUserOn(email, password, userAgent);

    if (LoginError.isSameError(tokens)) {
      return c.json({ message: "Password or email wrong." }, 400);
    }

    // Clear rate limit on successful login
    clearRateLimit(c);

    setCookie(c, JwtRefreshCookieName, tokens.refreshToken, {
      httpOnly: true,
      secure: isProduction(),
      sameSite: "lax",
      path: `${baseRoute}${routes.refresh.path}`,
      maxAge: getDurationInSeconds(tokenLifeTime.refreshToken),
      domain: securityConfig.cookieDomain,
    });

    c.header("Authorization", `Bearer ${tokens.accessToken}`);

    return c.json(
      {
        message: "Logged in successfully.",
        accessToken: tokens.accessToken,
      },
      200,
    );
  },
  (result, c) => {
    if (!result.success) {
      return c.json(
        {
          message: "Password or email wrong.",
        },
        400,
      );
    }
  },
);

app.openapi(
  routes.logout,
  async (c) => {
    const refreshToken = getCookie(c, JwtRefreshCookieName);

    if (refreshToken) {
      await UserManager.logUserOut(refreshToken);
    }

    console.log(`Got refresh token ${!!refreshToken}`, c.req.header("Cookie"));

    deleteCookie(c, JwtRefreshCookieName, { path: "/", domain: securityConfig.cookieDomain });
    return c.json({ message: "Logged out successfully" });
  },
  (result, c) => {
    if (!result.success) {
      return c.json(
        {
          message: "Token wrong.",
        },
        400,
      );
    }
  },
);

app.openapi(routes.logoutAll, async (c) => {
  const payload = c.get("jwtPayload") as UserPayload;
  await UserManager.logAllUserOut(payload.id);
  deleteCookie(c, JwtRefreshCookieName, { path: "/", domain: securityConfig.cookieDomain });
  return c.json({ message: "Logged out from all devices successfully" });
});

app.openapi(routes.profile, async (c) => {
  const verifiedUser = c.get("jwtPayload");

  const user = await UserManager.getUserFromProps({
    email: verifiedUser.email,
    id: verifiedUser.id,
  });

  if (!user) {
    return c.json({ message: "Could not find user." }, 400);
  }

  return c.json(
    {
      message: "Welcome to your private profile!",
      user: UserManager.clean(user),
    },
    200,
  );
});

app.openapi(routes.refresh, async (c) => {
  const refreshToken = getCookie(c, JwtRefreshCookieName);
  const userAgent = c.req.header("User-Agent");

  if (!refreshToken) {
    return c.json({ message: "Invalid refresh token." }, 401);
  }

  const tokens = await UserManager.refreshAccessToken(refreshToken, userAgent);

  if (tokens) {
    return c.json({ message: "Access Token refreshed", accessToken: tokens.accessToken }, 200);
  } else {
    deleteCookie(c, JwtRefreshCookieName, { path: "/", domain: securityConfig.cookieDomain });
    return c.json({ message: "Invalid refresh token." }, 401);
  }
});

app.openapi(routes.getOAuthAccounts, async (c) => {
  const payload = c.get("jwtPayload") as UserPayload;
  const accounts = await UserManager.getOAuthAccountsForUser(payload.id);

  return c.json({
    accounts: accounts.map((acc) => ({
      provider: acc.provider,
      linkedAt: acc.createdAt.toISOString(),
    })),
  });
});

app.openapi(routes.unlinkOAuthAccount, async (c) => {
  const payload = c.get("jwtPayload") as UserPayload;
  const { provider } = c.req.valid("param");

  const user = await UserManager.getUserFromId(payload.id);
  if (!user) {
    return c.json({ message: "User not found." }, HttpStatusCodes.NOT_FOUND);
  }

  const oauthAccounts = await UserManager.getOAuthAccountsForUser(payload.id);
  const hasPassword = user.password && user.password.length > 0;
  const isOnlyAuthMethod = oauthAccounts.length === 1 && !hasPassword;

  if (isOnlyAuthMethod) {
    return c.json(
      { message: "Cannot unlink the only authentication method. Please set a password first or link another OAuth provider." },
      HttpStatusCodes.BAD_REQUEST,
    );
  }

  const unlinked = await UserManager.unlinkOAuthAccount(payload.id, provider);

  if (!unlinked) {
    return c.json({ message: "OAuth account not found." }, HttpStatusCodes.NOT_FOUND);
  }

  return c.json({ message: "OAuth account unlinked successfully." });
});

// app.openapi(routes.validateInvite, async (c) => {
//   const { token } = c.req.valid("param");

//   const invite = await InviteManager.validateInvite(token);

//   if (InviteManager.InviteError.isSameError(invite)) {
//     return c.json({ message: invite.message }, 400);
//   }

//   return c.json({
//     valid: true,
//     email: invite.email || undefined,
//   });
// });

// app.openapi(routes.signupWithInvite, async (c) => {
//   const { token } = c.req.valid("param");
//   const { name, email, password } = c.req.valid("json");
//   const userAgent = c.req.header("User-Agent");

//   const invite = await InviteManager.validateInvite(token);

//   if (InviteManager.InviteError.isSameError(invite)) {
//     return c.json({ message: invite.message }, 400);
//   }

//   if (invite.email && invite.email !== email) {
//     return c.json({ message: "Email does not match invite." }, 400);
//   }

//   const newUser = await UserManager.createUser({ name, email, password });

//   if (UserCreateError.isSameError(newUser)) {
//     if (newUser.code === UserCreateError.codes.AlreadyExists) {
//       return c.json({ message: "User already exists." }, 409);
//     }
//     return c.json({ message: "Could not create user." }, 500);
//   }

//   // const markUsed = await InviteManager.markInviteUsed(token, newUser.id);

//   // if (InviteManager.InviteError.isSameError(markUsed)) {
//   //   console.error("Failed to mark invite as used:", markUsed.message);
//   // }

//   const tokens = await UserManager.logUserOn(email, password, userAgent);

//   if (LoginError.isSameError(tokens)) {
//     return c.json({ message: "Account created, but login failed. Please try logging in." }, 201);
//   }

//   setCookie(c, JwtRefreshCookieName, tokens.refreshToken, {
//     path: "/",
//     secure: isProd(),
//     httpOnly: true,
//     maxAge: getDurationInSeconds(tokenLifeTime.refresh),
//     sameSite: "Lax",
//   });

//   return c.json({
//       message: "Account created successfully.",
//       accessToken: tokens.accessToken,
//     },201);
// });

export default app;
