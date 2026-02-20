import { client } from "../client";
import type { paths } from "../schema";
import type { ItemFilters, ItemsResponse } from "../types";

export class ItemsService {
  static async getItems(filters?: ItemFilters): Promise<ItemsResponse> {
    const { data, error } = await client.GET("/items", {
      params: filters ? { query: filters as any } : undefined,
    });
    if (error) throw new Error("Failed to fetch items");
    return data!;
  }

  static async getItem(id: number) {
    const { data, error } = await client.GET("/items/{id}", {
      params: { path: { id: id.toString() } },
    });
    if (error) throw new Error("Failed to fetch item");
    return data!;
  }

  static async createItem(item: NonNullable<paths["/items"]["post"]["requestBody"]>["content"]["application/json"]) {
    const { data, error } = await client.POST("/items", { body: item });
    if (error) throw new Error(error.message || "Failed to create item");
    return data!;
  }

  static async updateItem(id: number, item: NonNullable<paths["/items/{id}"]["put"]["requestBody"]>["content"]["application/json"]) {
    const { data, error } = await client.PUT("/items/{id}", {
      params: { path: { id: id.toString() } },
      body: item,
    });
    if (error) throw new Error(error.message || "Failed to update item");
    return data!;
  }

  static async deleteItem(id: number) {
    const { data, error } = await client.DELETE("/items/{id}", {
      params: { path: { id: id.toString() } },
    });
    if (error) throw new Error(error.message || "Failed to delete item");
    return data!;
  }
}
