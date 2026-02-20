// apps/backend/src/lib/oauth.ts

export abstract class OAuth<ProviderName extends string, TUserInfo extends UserInfo<ProviderName>> {
  protected clientId: string;
  protected clientSecret: string;
  protected redirectUri: string | null;
  protected scopes: string[];
  protected authUrl: string;
  protected tokenUrl: string;
  protected userInfoUrl: string;

  constructor(clientId: string, clientSecret: string, authUrl: string, tokenUrl: string, userInfoUrl: string, scopes?: string | string[]) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.redirectUri = null;
    this.authUrl = authUrl;
    this.tokenUrl = tokenUrl;
    this.userInfoUrl = userInfoUrl;
    if (scopes) {
      this.scopes = Array.isArray(scopes) ? scopes : [scopes];
    } else {
      this.scopes = [];
    }
  }

  private getAuthUrl(state: string): URL {
    const url = new URL(this.authUrl);
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", this.scopes.join(" "));
    url.searchParams.set("state", state);
    url.searchParams.set("redirect_uri", this.redirectUri!);
    return url;
  }

  public setRedirectURI(uri: string) {
    this.redirectUri = uri;
  }

  public getRedirectUrl(state: string): URL {
    return this.getAuthUrl(state);
  }

  public async getAccessToken(code: string): Promise<{ access_token: string; [key: string]: any }> {
    const response = await fetch(this.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        grant_type: "authorization_code",
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code: code,
        redirect_uri: this.redirectUri,
      }),
    });
    return response.json() as unknown as { access_token: string; [key: string]: any };
  }

  public async getUserInfo(accessToken: string): Promise<TUserInfo> {
    const response = await fetch(this.userInfoUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "Storage-App",
      },
    });
    return response.json() as unknown as TUserInfo;
  }
}

// --- Type Definitions ---

export interface BaseUserInfo {
  name: string;
  email: string;
  avatarUrl: string;
}

export type UserInfo<T extends string> = { provider: Lowercase<T>; providerId: string | number } & {} & BaseUserInfo;

// --- GitHub Implementation ---

export type GithubUserInfo = UserInfo<"Github">;

export class GithubOauth extends OAuth<"Github", GithubUserInfo> {
  constructor(clientId: string, clientSecret: string, scopes?: string | string[]) {
    super(
      clientId,
      clientSecret,
      "https://github.com/login/oauth/authorize",
      "https://github.com/login/oauth/access_token",
      "https://api.github.com/user",
      scopes || ["user:email"],
    );
  }

  public override async getUserInfo(accessToken: string): Promise<GithubUserInfo> {
    const userResponse = await fetch(this.userInfoUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "Storage-App",
      },
    });

    const githubUser = (await userResponse.json()) as { email?: string; id: string; name: string; login: string; avatar_url: string };

    let userEmail = githubUser.email;
    if (!userEmail) {
      const emailsResponse = await fetch("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "User-Agent": "Storage-App",
        },
      });
      const emails = (await emailsResponse.json()) as {
        email: string;
        primary: boolean;
        verified: boolean;
      }[];
      const primaryEmail = emails.find((email) => email.primary && email.verified);
      if (primaryEmail) {
        userEmail = primaryEmail.email;
      }
    }

    if (!userEmail) {
      throw new Error("Could not retrieve a verified primary email from GitHub.");
    }

    return {
      provider: "github",
      providerId: githubUser.id,
      name: githubUser.name ?? githubUser.login,
      email: userEmail,
      avatarUrl: githubUser.avatar_url,
    };
  }
}

// --- Google Implementation ---

export type GoogleUserInfo = UserInfo<"Google">;

export class GoogleOauth extends OAuth<"Google", GoogleUserInfo> {
  constructor(clientId: string, clientSecret: string, scopes?: string | string[]) {
    super(
      clientId,
      clientSecret,
      "https://accounts.google.com/o/oauth2/v2/auth",
      "https://oauth2.googleapis.com/token",
      "https://www.googleapis.com/oauth2/v3/userinfo",
      scopes || ["openid", "profile", "email"],
    );
  }

  public override async getUserInfo(accessToken: string): Promise<GoogleUserInfo> {
    const userResponse = await super.getUserInfo(accessToken);
    const googleUser = userResponse as unknown as { sub: string; name: string; email: string; picture: string };

    return {
      provider: "google",
      providerId: googleUser.sub,
      name: googleUser.name,
      email: googleUser.email,
      avatarUrl: googleUser.picture,
    };
  }
}

// --- Authentik Implementation ---

export type AuthentikUserInfo = UserInfo<"Authentik">;

export class AuthentikOauth extends OAuth<"Authentik", AuthentikUserInfo> {
  constructor(clientId: string, clientSecret: string, domain: string, scopes?: string | string[]) {
    const issuer = new URL(domain);
    super(
      clientId,
      clientSecret,
      `${issuer}application/o/authorize/`,
      `${issuer}application/o/token/`,
      `${issuer}application/o/userinfo/`,
      scopes || ["openid", "profile", "email"],
    );
  }

  // Authentik and other stricter OIDC providers prefer HTTP Basic Auth for the token endpoint.
  public override async getAccessToken(code: string): Promise<{ access_token: string; [key: string]: any }> {
    const basicAuth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString("base64");

    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code: code,
      redirect_uri: this.redirectUri!,
    });

    const response = await fetch(this.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${basicAuth}`,
        Accept: "application/json",
      },
      body: body.toString(),
    });
    return response.json() as unknown as { access_token: string; [key: string]: any };
  }

  public override async getUserInfo(accessToken: string): Promise<AuthentikUserInfo> {
    const userResponse = await super.getUserInfo(accessToken);
    const authentikUser = userResponse as unknown as { sub: string; name: string; email: string; picture: string };

    return {
      provider: "authentik",
      providerId: authentikUser.sub,
      name: authentikUser.name,
      email: authentikUser.email,
      avatarUrl: authentikUser.picture,
    };
  }
}
