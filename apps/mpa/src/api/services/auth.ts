import { client, TokenManager } from "../client";
import type { OAuthProvider } from "../types";

export class AuthService {
  static async login(email: string, password: string) {
    const { data, error } = await client.POST("/auth", {
      body: { email, password },
    });

    if (error) throw new Error(error.message || "Login failed");
    if (!data) throw new Error("No data received");

    TokenManager.saveToken(data.accessToken);
    return data;
  }

  static async logout() {
    await client.DELETE("/auth/logout", {});
    TokenManager.clearToken();
  }

  static async getProfile() {
    const { data, error } = await client.GET("/auth/profile", {});
    if (error) throw new Error(error.message || "Failed to fetch profile");
    return data!;
  }

  static async refreshToken() {
    const { data, error } = await client.POST("/auth/refresh", {});
    if (error) throw new Error("Failed to refresh token");
    if (data) {
      TokenManager.saveToken(data.accessToken);
    }
    return data!;
  }

  static async getOAuthAccounts() {
    const { data, error } = await client.GET("/auth/oauth-accounts", {});
    if (error) throw new Error("Failed to fetch OAuth accounts");
    return data!;
  }

  static async unlinkOAuthAccount(provider: OAuthProvider) {
    const { data, error } = await client.DELETE("/auth/oauth-accounts/{provider}", {
      params: { path: { provider } },
    });
    if (error) throw new Error(error.message || "Failed to unlink OAuth account");
    return data!;
  }

  static getOAuthLoginUrl(provider: OAuthProvider, mode: "login" | "signup" | "link" = "login"): string {
    const API_BASE = window.__CONFIG__?.API_BASE || "http://localhost:3000";
    let url = `${API_BASE}/oauth/${provider}?mode=${mode}`;
    if (mode === "link") {
      const token = TokenManager.getAccessToken();
      if (token) {
        url += `&token=${encodeURIComponent(token)}`;
      }
    }
    return url;
  }

  static handleOAuthCallback(token: string): void {
    TokenManager.saveToken(token);
  }

  static isLoggedIn(): boolean {
    return TokenManager.isLoggedIn();
  }

  static getAccessToken(): string | null {
    return TokenManager.getAccessToken();
  }
}
