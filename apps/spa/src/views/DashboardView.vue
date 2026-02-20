<script setup lang="ts">
import { onMounted, ref } from "vue";
import { client } from "@/api/client";

const stats = ref({
  totalItems: 0,
  lowStockCount: 0,
  outOfStockCount: 0,
  shoppingListCount: 0,
});
const loading = ref(true);

onMounted(async () => {
  const { data } = await client.GET("/stats");
  if (data) {
    stats.value = data;
  }
  loading.value = false;
});
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold text-gray-900 mb-6">Dashboard</h1>

    <div v-if="loading" class="flex justify-center py-12">
      <div
        class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"
      ></div>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <div class="bg-white rounded-lg shadow p-6">
        <div class="text-sm font-medium text-gray-500">Total Items</div>
        <div class="mt-2 text-3xl font-bold text-gray-900">
          {{ stats.totalItems }}
        </div>
      </div>

      <div class="bg-white rounded-lg shadow p-6">
        <div class="text-sm font-medium text-gray-500">Low Stock</div>
        <div class="mt-2 text-3xl font-bold text-yellow-600">
          {{ stats.lowStockCount }}
        </div>
      </div>

      <div class="bg-white rounded-lg shadow p-6">
        <div class="text-sm font-medium text-gray-500">Out of Stock</div>
        <div class="mt-2 text-3xl font-bold text-red-600">
          {{ stats.outOfStockCount }}
        </div>
      </div>

      <div class="bg-white rounded-lg shadow p-6">
        <div class="text-sm font-medium text-gray-500">Shopping List</div>
        <div class="mt-2 text-3xl font-bold text-blue-600">
          {{ stats.shoppingListCount }}
        </div>
      </div>
    </div>

    <div class="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
      <RouterLink
        to="/items"
        class="block bg-white rounded-lg shadow p-6 hover:shadow-md transition-shadow"
      >
        <h2 class="text-lg font-semibold text-gray-900">Manage Items</h2>
        <p class="mt-2 text-gray-600">
          View and manage your storage items, update quantities, and track stock
          levels.
        </p>
      </RouterLink>

      <RouterLink
        to="/shopping"
        class="block bg-white rounded-lg shadow p-6 hover:shadow-md transition-shadow"
      >
        <h2 class="text-lg font-semibold text-gray-900">Shopping List</h2>
        <p class="mt-2 text-gray-600">
          Check your shopping list and keep track of items you need to buy.
        </p>
      </RouterLink>

      <RouterLink
        to="/locations"
        class="block bg-white rounded-lg shadow p-6 hover:shadow-md transition-shadow"
      >
        <h2 class="text-lg font-semibold text-gray-900">Locations</h2>
        <p class="mt-2 text-gray-600">
          Manage storage locations like fridge, pantry, and freezer.
        </p>
      </RouterLink>

      <RouterLink
        to="/settings"
        class="block bg-white rounded-lg shadow p-6 hover:shadow-md transition-shadow"
      >
        <h2 class="text-lg font-semibold text-gray-900">Settings</h2>
        <p class="mt-2 text-gray-600">
          Configure your notification preferences and account settings.
        </p>
      </RouterLink>
    </div>
  </div>
</template>
