import createClient from "openapi-fetch";
import type { paths } from "./schema";
import { redirect } from "../router";

const API_BASE = window.__CONFIG__?.API_BASE || "http://localhost:3000";

export const client = createClient<paths>({
  baseUrl: API_BASE,
  credentials: "include",
});

declare global {
  interface Window {
    __CONFIG__?: {
      API_BASE?: string;
    };
  }
}

class TokenManager {
  private static accessToken: string | null = null;

  static loadToken(): void {
    TokenManager.accessToken = localStorage.getItem("accessToken");
  }

  static saveToken(token: string): void {
    TokenManager.accessToken = token;
    localStorage.setItem("accessToken", token);
  }

  static clearToken(): void {
    TokenManager.accessToken = null;
    localStorage.removeItem("accessToken");
  }

  static getAccessToken(): string | null {
    return TokenManager.accessToken;
  }

  static getCsrfToken(): string | null {
    const cookies = document.cookie.split("; ");
    const csrfCookie = cookies.find((cookie) => cookie.startsWith("csrf_token="));
    return csrfCookie ? csrfCookie.split("=")[1] : null;
  }

  static isLoggedIn(): boolean {
    return !!TokenManager.accessToken;
  }
}

TokenManager.loadToken();

client.use({
  async onRequest({ request }) {
    const token = TokenManager.getAccessToken();
    if (token) {
      request.headers.set("Authorization", `Bearer ${token}`);
    }

    const method = request.method.toUpperCase();
    if (["POST", "PUT", "DELETE", "PATCH"].includes(method)) {
      const csrfToken = TokenManager.getCsrfToken();
      if (csrfToken) {
        request.headers.set("X-CSRF-Token", csrfToken);
      }
    }

    return request;
  },

  async onResponse({ response }) {
    if (response.status === 401) {
      TokenManager.clearToken();
      redirect("authLogin");
    }
    return response;
  },
});

export { TokenManager };
