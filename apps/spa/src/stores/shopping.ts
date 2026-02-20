import { defineStore } from "pinia";
import { ref } from "vue";
import { client } from "@/api/client";
import type { components } from "@/api/schema";

type ShoppingListItem = components["schemas"]["ShoppingListItemWithDetails"];

export const useShoppingStore = defineStore("shopping", () => {
  const items = ref<ShoppingListItem[]>([]);
  const loading = ref(false);

  async function fetchItems(params?: { search?: string; sortBy?: "itemName" | "amount" | "itemAmount"; sortOrder?: "asc" | "desc" }) {
    loading.value = true;
    try {
      const { data, error } = await client.GET("/shopping-list", {
        params: { query: params },
      });

      if (error) {
        console.error("Failed to fetch shopping list:", error);
        return;
      }

      items.value = data.shoppingList;
    } finally {
      loading.value = false;
    }
  }

  async function addItem(itemId: number, amount: number = 1) {
    const { error } = await client.POST("/shopping-list", {
      body: { itemId, amount },
    });

    if (error) {
      throw new Error("Failed to add item to shopping list");
    }

    await fetchItems();
  }

  async function updateItem(id: number, amount: number) {
    const { error } = await client.PUT("/shopping-list/{id}", {
      params: { path: { id: id.toString() } },
      body: { amount },
    });

    if (error) {
      throw new Error("Failed to update shopping list item");
    }

    await fetchItems();
  }

  async function removeItem(id: number) {
    const { error } = await client.DELETE("/shopping-list/{id}", {
      params: { path: { id: id.toString() } },
    });

    if (error) {
      throw new Error("Failed to remove item from shopping list");
    }

    await fetchItems();
  }

  return {
    items,
    loading,
    fetchItems,
    addItem,
    updateItem,
    removeItem,
  };
});
