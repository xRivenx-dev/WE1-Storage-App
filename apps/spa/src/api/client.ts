import createClient from "openapi-fetch";
import router from "@/router";
import { useAuthStore } from "@/stores/auth";
import type { paths } from "./schema";

const API_BASE = window.__CONFIG__?.API_BASE || "http://localhost:3000";

export const client = createClient<paths>({
  baseUrl: API_BASE,
  credentials: "include",
});

function getCsrfToken(): string | null {
  const cookies = document.cookie.split("; ");
  const csrfCookie = cookies.find((cookie) => cookie.startsWith("csrf_token="));
  return csrfCookie ? csrfCookie.split("=")[1] : null;
}

client.use({
  async onRequest({ request }) {
    const authStore = useAuthStore();
    const token = authStore.accessToken;
    if (token) {
      request.headers.set("Authorization", `Bearer ${token}`);
    }

    const method = request.method.toUpperCase();
    if (["POST", "PUT", "DELETE", "PATCH"].includes(method)) {
      const csrfToken = getCsrfToken();
      if (csrfToken) {
        request.headers.set("X-CSRF-Token", csrfToken);
      }
    }

    return request;
  },

  async onResponse({ response }) {
    if (response.status === 401) {
      const authStore = useAuthStore();
      authStore.clearAuth();
      router.push({ name: "login" });
    }
    return response;
  },
});
