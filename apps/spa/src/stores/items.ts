import { defineStore } from "pinia";
import { ref } from "vue";
import { client } from "@/api/client";
import type { components } from "@/api/schema";

type Item = components["schemas"]["ItemWithLocation"];

export const useItemsStore = defineStore("items", () => {
  const items = ref<Item[]>([]);
  const loading = ref(false);
  const pagination = ref({
    page: 1,
    limit: 20,
    totalItems: 0,
    totalPages: 0,
  });
  const facets = ref<{
    locations: { value: string; count: number }[];
    stockStatus: { value: "low" | "out" | "ok"; count: number }[];
    totalCount: number;
  }>({
    locations: [],
    stockStatus: [],
    totalCount: 0,
  });

  async function fetchItems(params?: {
    search?: string;
    location?: string;
    stockStatus?: "low" | "out" | "ok";
    sortBy?: "name" | "amount" | "locationId" | "subtype" | "weight" | "minimum";
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
  }) {
    loading.value = true;
    try {
      const { data, error } = await client.GET("/items", {
        params: {
          query: {
            search: params?.search,
            location: params?.location,
            stockStatus: params?.stockStatus,
            sortBy: params?.sortBy,
            sortOrder: params?.sortOrder,
            page: params?.page?.toString(),
            limit: params?.limit?.toString(),
          },
        },
      });

      if (error) {
        console.error("Failed to fetch items:", error);
        return;
      }

      items.value = data.items;
      pagination.value = data.pagination;
      facets.value = data.facets;
    } finally {
      loading.value = false;
    }
  }

  async function createItem(item: { name: string; weight: string; subtype?: string | null; amount?: number; locationId: number; minimum?: number | null }) {
    const { error } = await client.POST("/items", {
      body: item,
    });

    if (error) {
      throw new Error("Failed to create item");
    }

    await fetchItems();
  }

  async function updateItem(
    id: number,
    item: {
      name?: string;
      weight?: string;
      subtype?: string | null;
      amount?: number;
      locationId?: number;
      minimum?: number | null;
    },
  ) {
    const { error } = await client.PUT("/items/{id}", {
      params: { path: { id: id.toString() } },
      body: item,
    });

    if (error) {
      throw new Error("Failed to update item");
    }

    await fetchItems();
  }

  async function deleteItem(id: number) {
    const { error } = await client.DELETE("/items/{id}", {
      params: { path: { id: id.toString() } },
    });

    if (error) {
      throw new Error("Failed to delete item");
    }

    await fetchItems();
  }

  return {
    items,
    loading,
    pagination,
    facets,
    fetchItems,
    createItem,
    updateItem,
    deleteItem,
  };
});
