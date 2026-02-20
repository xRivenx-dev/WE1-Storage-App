import { defineStore } from "pinia";
import { ref } from "vue";
import { client } from "@/api/client";
import type { components } from "@/api/schema";

type Location = components["schemas"]["Location"];

export const useLocationsStore = defineStore("locations", () => {
  const locations = ref<Location[]>([]);
  const loading = ref(false);

  async function fetchLocations() {
    loading.value = true;
    try {
      const { data, error } = await client.GET("/locations");

      if (error) {
        console.error("Failed to fetch locations:", error);
        return;
      }

      locations.value = data.locations;
    } finally {
      loading.value = false;
    }
  }

  async function createLocation(location: { name: string; description: string | null }) {
    const { data, error } = await client.POST("/locations", {
      body: location,
    });

    if (error) {
      throw new Error("Failed to create location");
    }

    await fetchLocations();
    return data;
  }

  async function updateLocation(id: number, location: { name?: string; description?: string | null }) {
    const { data, error } = await client.PUT("/locations/{id}", {
      params: { path: { id: id.toString() } },
      body: location,
    });

    if (error) {
      throw new Error("Failed to update location");
    }

    await fetchLocations();
    return data;
  }

  async function deleteLocation(id: number) {
    const { error } = await client.DELETE("/locations/{id}", {
      params: { path: { id: id.toString() } },
    });

    if (error) {
      throw new Error("Failed to delete location");
    }

    await fetchLocations();
  }

  return {
    locations,
    loading,
    fetchLocations,
    createLocation,
    updateLocation,
    deleteLocation,
  };
});
