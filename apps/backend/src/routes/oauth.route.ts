import { createRoute, z } from "@hono/zod-openapi";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { verify } from "hono/jwt";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";
import UserManager, { OAuthUserCreateError } from "../api/UserManager";
import { AuthentikOauth, GithubOauth, GoogleOauth, type UserPayload } from "../lib/auth";
import { createOpenApiRoute } from "../lib/createApp";
import { env, isDevelopment, oauthProviders } from "../lib/config/env";

const app = createOpenApiRoute();

const FRONTEND_URL = env.FRONTEND_URL.split(",")[0];

type OAuthMode = "login" | "signup" | "link";

function getProvider(providerName: string) {
  const name = providerName.toLowerCase();
  switch (name) {
    case "github":
      if (!oauthProviders.github.isConfigured()) return null;
      return new GithubOauth(oauthProviders.github.clientId, oauthProviders.github.clientSecret);
    case "google":
      if (!oauthProviders.google.isConfigured()) return null;
      return new GoogleOauth(oauthProviders.google.clientId, oauthProviders.google.clientSecret);
    case "authentik":
      if (!oauthProviders.authentik.isConfigured()) return null;
      return new AuthentikOauth(oauthProviders.authentik.clientId, oauthProviders.authentik.clientSecret, oauthProviders.authentik.baseUrl);
    default:
      return null;
  }
}

const supportedProviders = ["github", "google", "authentik"] as const;

const routes = {
  providersRoute: createRoute({
    method: "get",
    path: "/providers",
    tags: ["oauth"],
    summary: "List configured OAuth providers",
    description: "Returns a list of OAuth providers that are configured and available for use.",
    responses: {
      [HttpStatusCodes.OK]: jsonContent(
        z.object({
          providers: z.array(z.enum(supportedProviders)),
        }),
        "List of configured OAuth providers.",
      ),
    },
  }),
  redirectRoute: createRoute({
    method: "get",
    path: "/{provider}",
    tags: ["oauth"],
    summary: "Redirect to provider",
    description: "Redirects the user to the provider's authorization page.",
    request: {
      params: z.object({
        provider: z.enum(supportedProviders),
      }),
      query: z.object({
        mode: z.enum(["login", "signup", "link"]).default("login"),
        token: z.string().optional(),
      }),
    },
    responses: {
      [HttpStatusCodes.MOVED_PERMANENTLY]: {
        description: "Redirect the user to the provider's authorization page.",
      },
      [HttpStatusCodes.BAD_REQUEST]: {
        description: "Invalid provider or mode.",
      },
    },
  }),
  callbackRoute: createRoute({
    method: "get",
    path: "/callback/{provider}",
    tags: ["oauth"],
    summary: "Callback from provider",
    description: "Handles the callback from the provider after user authorization.",
    request: {
      params: z.object({
        provider: z.enum(supportedProviders),
      }),
      query: z.object({
        code: z.string(),
        state: z.string(),
      }),
    },
    responses: {
      [HttpStatusCodes.MOVED_PERMANENTLY]: {
        description: "Redirect to frontend with token or error.",
      },
      [HttpStatusCodes.BAD_REQUEST]: {
        description: "Invalid state or code.",
      },
      [HttpStatusCodes.INTERNAL_SERVER_ERROR]: {
        description: "Failed to authenticate.",
      },
    },
  }),
};

app.openapi(routes.providersRoute, async (c) => {
  const configuredProviders = supportedProviders.filter((provider) => {
    return oauthProviders[provider].isConfigured();
  });

  return c.json({ providers: configuredProviders });
});

app.openapi(routes.redirectRoute, async (c) => {
  const { provider: providerName } = c.req.valid("param");
  const { mode, token } = c.req.valid("query");
  const state = Bun.randomUUIDv7();

  const provider = getProvider(providerName);
  if (!provider) {
    return c.json({ error: "Invalid provider" }, HttpStatusCodes.BAD_REQUEST);
  }

  const redirectUri = `${c.req.url.split("/oauth")[0]}/oauth/callback/${providerName}`;
  provider.setRedirectURI(redirectUri);

  const cookieOptions = {
    path: "/",
    httpOnly: true,
    secure: !isDevelopment(),
    sameSite: "Lax" as const,
    maxAge: 600,
  };

  setCookie(c, "oauth_state", state, cookieOptions);
  setCookie(c, "oauth_mode", mode, cookieOptions);

  if (mode === "link" && token) {
    setCookie(c, "oauth_link_token", token, cookieOptions);
  }

  const authUrl = provider.getRedirectUrl(state);
  return c.redirect(authUrl.toString(), HttpStatusCodes.MOVED_PERMANENTLY);
});

app.openapi(routes.callbackRoute, async (c) => {
  const { provider: providerName } = c.req.valid("param");
  const { code, state } = c.req.valid("query");
  const storedState = getCookie(c, "oauth_state");
  const mode = (getCookie(c, "oauth_mode") || "login") as OAuthMode;
  const linkToken = getCookie(c, "oauth_link_token");
  const userAgent = c.req.header("User-Agent");

  deleteCookie(c, "oauth_state", { path: "/" });
  deleteCookie(c, "oauth_mode", { path: "/" });
  deleteCookie(c, "oauth_link_token", { path: "/" });

  const redirectWithError = (error: string) => {
    const errorUrl = `${FRONTEND_URL}/html/auth/oauth-callback.html?error=${encodeURIComponent(error)}`;
    return c.redirect(errorUrl, HttpStatusCodes.MOVED_PERMANENTLY);
  };

  const redirectWithSuccess = (accessToken: string) => {
    const successUrl = `${FRONTEND_URL}/html/auth/oauth-callback.html?token=${encodeURIComponent(accessToken)}`;
    return c.redirect(successUrl, HttpStatusCodes.MOVED_PERMANENTLY);
  };

  const redirectToSettings = () => {
    const settingsUrl = `${FRONTEND_URL}/html/settings/index.html?oauth_linked=${providerName}`;
    return c.redirect(settingsUrl, HttpStatusCodes.MOVED_PERMANENTLY);
  };

  if (!state || state !== storedState) {
    return redirectWithError("Invalid state. Please try again.");
  }

  const provider = getProvider(providerName);
  if (!provider) {
    return redirectWithError("Invalid provider.");
  }

  try {
    const redirectUri = `${c.req.url.split("/oauth")[0]}/oauth/callback/${providerName}`;
    provider.setRedirectURI(redirectUri);

    const tokenData = await provider.getAccessToken(code);
    const accessToken = tokenData.access_token;
    if (!accessToken) {
      return redirectWithError("Failed to retrieve access token.");
    }

    const userInfo = await provider.getUserInfo(accessToken);
    const providerId = String(userInfo.providerId);

    if (mode === "link") {
      if (!linkToken) {
        return redirectWithError("No authentication token provided for linking.");
      }

      try {
        const payload = (await verify(linkToken, env.JWT_SECRET)) as UserPayload;
        const user = await UserManager.getUserFromId(payload.id);
        if (!user) {
          return redirectWithError("User not found.");
        }

        const existingOAuthUser = await UserManager.findUserByOAuth(providerName, providerId);
        if (existingOAuthUser && existingOAuthUser.id !== user.id) {
          return redirectWithError("This OAuth account is already linked to another user.");
        }

        const linked = await UserManager.linkOAuthAccount(user.id, providerName, providerId);
        if (!linked) {
          return redirectWithError("Failed to link OAuth account. It may already be linked.");
        }

        return redirectToSettings();
      } catch {
        return redirectWithError("Invalid or expired authentication token.");
      }
    }

    if (mode === "login") {
      const existingUser = await UserManager.findUserByOAuth(providerName, providerId);
      if (existingUser) {
        const tokens = await UserManager.issueTokensForUser(existingUser, userAgent);
        return redirectWithSuccess(tokens.accessToken);
      }

      const result = await UserManager.createUserFromOAuth(userInfo.name, userInfo.email, providerName, providerId);

      if (OAuthUserCreateError.isSameError(result)) {
        if (result.code === OAuthUserCreateError.codes.EmailExists) {
          return redirectWithError("An account with this email already exists. Please login and link this OAuth provider.");
        }
        return redirectWithError(result.message);
      }

      const tokens = await UserManager.issueTokensForUser(result, userAgent);
      return redirectWithSuccess(tokens.accessToken);
    }

    if (mode === "signup") {
      const existingOAuthUser = await UserManager.findUserByOAuth(providerName, providerId);
      if (existingOAuthUser) {
        const tokens = await UserManager.issueTokensForUser(existingOAuthUser, userAgent);
        return redirectWithSuccess(tokens.accessToken);
      }

      const result = await UserManager.createUserFromOAuth(userInfo.name, userInfo.email, providerName, providerId);

      if (OAuthUserCreateError.isSameError(result)) {
        if (result.code === OAuthUserCreateError.codes.EmailExists) {
          return redirectWithError("An account with this email already exists. Please login and link this OAuth provider.");
        }
        return redirectWithError(result.message);
      }

      const tokens = await UserManager.issueTokensForUser(result, userAgent);
      return redirectWithSuccess(tokens.accessToken);
    }

    return redirectWithError("Invalid mode.");
  } catch (error) {
    console.error(`Error in ${providerName} OAuth callback:`, error);
    return redirectWithError("An error occurred during authentication.");
  }
});

export default app;
