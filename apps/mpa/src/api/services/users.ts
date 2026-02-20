import { client } from "../client";
import type { UserSettings } from "../types";

export class UsersService {
  static async getUsers() {
    const { data, error } = await client.GET("/users", {});
    if (error) throw new Error("Failed to fetch users");
    return data!;
  }

  static async createUser(user: { name: string; email: string; password: string }) {
    const body = { ...user, lowStockNotify: true, emailNotify: true };
    const { data, error } = await client.POST("/users", { body });
    if (error) throw new Error(error.message || "Failed to create user");
    return data!;
  }

  static async deleteUser(id: number) {
    const { data, error } = await client.DELETE("/users/{id}", {
      params: { path: { id: id.toString() } },
    });
    if (error) throw new Error(error.message || "Failed to delete user");
    return data!;
  }

  static async resetUserPassword(id: number, newPassword: string) {
    const { data, error } = await client.POST("/users/{id}/reset-password", {
      params: { path: { id } },
      body: { newPassword },
    });
    if (error) throw new Error(error.message || "Failed to reset password");
    return data!;
  }

  static async getUserSettings() {
    const { data, error } = await client.GET("/users/settings", {});
    if (error) throw new Error("Failed to fetch settings");
    return data!;
  }

  static async updateUserSettings(settings: UserSettings) {
    const { data, error } = await client.PUT("/users/settings", { body: settings });
    if (error) throw new Error(error.message || "Failed to update settings");
    return data!;
  }

  static async isFirstUser() {
    const { data, error } = await client.GET("/users/first-user", {});
    if (error) throw new Error("Failed to fetch first user");
    return data!;
  }
}
