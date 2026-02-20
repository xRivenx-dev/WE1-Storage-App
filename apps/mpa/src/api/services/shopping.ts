import { client } from "../client";
import type { paths } from "../schema";
import type { ShoppingListFilters } from "../types";

export class ShoppingService {
  static async getShoppingList(filters?: ShoppingListFilters) {
    const { data, error } = await client.GET("/shopping-list", {
      params: filters ? { query: filters as any } : undefined,
    });
    if (error) throw new Error("Failed to fetch shopping list");
    return data!;
  }

  static async createShoppingItem(body: NonNullable<paths["/shopping-list"]["post"]["requestBody"]>["content"]["application/json"]) {
    const { data, error } = await client.POST("/shopping-list", { body });
    if (error) throw new Error("Failed to create shopping item");
    return data!;
  }

  static async updateShoppingItem(id: number, body: NonNullable<paths["/shopping-list/{id}"]["put"]["requestBody"]>["content"]["application/json"]) {
    const { data, error } = await client.PUT("/shopping-list/{id}", {
      params: { path: { id : id.toString()} },
      body,
    });
    if (error) throw new Error("Failed to update shopping item");
    return data!;
  }

  static async deleteShoppingItem(id: number) {
    const { data, error } = await client.DELETE("/shopping-list/{id}", {
      params: { path: { id : id.toString()} },
    });
    if (error) throw new Error("Failed to delete shopping item");
    return data!;
  }
}
