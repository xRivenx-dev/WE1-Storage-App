import { client } from "../client";
import type { AppSettings } from "../types";

export class SettingsService {
  static async getSettings() {
    const { data, error } = await client.GET("/settings", {});
    if (error) throw new Error("Failed to fetch app settings");
    return data!;
  }

  static async updateSettings(settings: AppSettings) {
    const { data, error } = await client.PUT("/settings", { body: settings });
    if (error) throw new Error(error.message || "Failed to update app settings");
    return data!;
  }

  static async getStats() {
    const { data, error } = await client.GET("/stats", {});
    if (error) throw new Error("Failed to fetch stats");
    return data!;
  }

  static async getOAuthProviders() {
    const { data, error } = await client.GET("/oauth/providers", {});
    if (error) throw new Error("Failed to fetch OAuth providers");
    return data!;
  }

  static async getAuditLogs() {
    const { data, error } = await client.GET("/audit", {});
    if (error) throw new Error("Failed to fetch audit logs");
    return data!;
  }
}
