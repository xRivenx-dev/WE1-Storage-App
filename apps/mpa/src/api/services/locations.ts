import { client } from "../client";
import type { paths } from "../schema";

export class LocationsService {
  static async getLocations() {
    const { data, error } = await client.GET("/locations", {});
    if (error) throw new Error("Failed to fetch locations");
    return data!;
  }

  static async getLocation(id: number) {
    const { data, error } = await client.GET("/locations/{id}", {
      params: { path: { id: id.toString() } },
    });
    if (error) throw new Error(error.message || "Failed to fetch location");
    return data!;
  }

  static async createLocation(body: NonNullable<paths["/locations"]["post"]["requestBody"]>["content"]["application/json"]) {
    const { data, error } = await client.POST("/locations", { body });
    if (error) throw new Error(error.message || "Failed to create location");
    return data!;
  }

  static async updateLocation(id: number, body: NonNullable<paths["/locations/{id}"]["put"]["requestBody"]>["content"]["application/json"]) {
    const { data, error } = await client.PUT("/locations/{id}", {
      params: { path: { id: id.toString() } },
      body,
    });
    if (error) throw new Error(error.message || "Failed to update location");
    return data!;
  }

  static async deleteLocation(id: number) {
    const { data, error } = await client.DELETE("/locations/{id}", {
      params: { path: { id: id.toString() } },
    });
    if (error) throw new Error(error.message || "Failed to delete location");
    return data!;
  }
}
