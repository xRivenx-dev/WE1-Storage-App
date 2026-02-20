<script setup lang="ts">
import { onMounted, ref } from "vue";
import type { components } from "@/api/schema";
import { useItemsStore } from "@/stores/items";
import { useLocationsStore } from "@/stores/locations";

type Item = components["schemas"]["ItemWithLocation"];

const itemsStore = useItemsStore();
const locationsStore = useLocationsStore();

const search = ref("");
const selectedLocation = ref("");
const selectedStockStatus = ref<"" | "low" | "out" | "ok">("");
const showModal = ref(false);
const editingItem = ref<Item | null>(null);

const form = ref({
  name: "",
  weight: "",
  subtype: "",
  amount: 0,
  locationId: 0,
  minimum: 0,
});

onMounted(async () => {
  await Promise.all([itemsStore.fetchItems(), locationsStore.fetchLocations()]);
});

async function applyFilters() {
  await itemsStore.fetchItems({
    search: search.value || undefined,
    location: selectedLocation.value || undefined,
    stockStatus: selectedStockStatus.value || undefined,
  });
}

function openCreateModal() {
  editingItem.value = null;
  form.value = {
    name: "",
    weight: "",
    subtype: "",
    amount: 0,
    locationId: locationsStore.locations[0]?.id || 0,
    minimum: 0,
  };
  showModal.value = true;
}

function openEditModal(item: Item) {
  editingItem.value = item;
  form.value = {
    name: item.name,
    weight: item.weight,
    subtype: item.subtype || "",
    amount: item.amount,
    locationId: item.locationId,
    minimum: item.minimum || 0,
  };
  showModal.value = true;
}

async function saveItem() {
  const itemData = {
    name: form.value.name,
    weight: form.value.weight,
    subtype: form.value.subtype || null,
    amount: form.value.amount,
    locationId: form.value.locationId,
    minimum: form.value.minimum || null,
  };

  if (editingItem.value) {
    await itemsStore.updateItem(editingItem.value.id!, itemData);
  } else {
    await itemsStore.createItem(itemData);
  }

  showModal.value = false;
}

async function deleteItem(id: number) {
  if (confirm("Are you sure you want to delete this item?")) {
    await itemsStore.deleteItem(id);
  }
}

async function updateAmount(item: Item, delta: number) {
  const newAmount = Math.max(0, item.amount + delta);
  await itemsStore.updateItem(item.id!, { amount: newAmount });
}

function getStockClass(item: Item): string {
  if (item.amount === 0) return "bg-red-100 text-red-800";
  if (item.minimum && item.amount <= item.minimum) return "bg-yellow-100 text-yellow-800";
  return "bg-green-100 text-green-800";
}
</script>

<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold text-gray-900">Items</h1>
      <button
        @click="openCreateModal"
        class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
      >
        Add Item
      </button>
    </div>

    <div class="bg-white rounded-lg shadow p-4 mb-6">
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <input
          v-model="search"
          type="text"
          placeholder="Search items..."
          class="px-3 py-2 border border-gray-300 rounded-md"
          @input="applyFilters"
        />

        <select
          v-model="selectedLocation"
          class="px-3 py-2 border border-gray-300 rounded-md"
          @change="applyFilters"
        >
          <option value="">All Locations</option>
          <option v-for="loc in locationsStore.locations" :key="loc.id" :value="loc.name">
            {{ loc.name }}
          </option>
        </select>

        <select
          v-model="selectedStockStatus"
          class="px-3 py-2 border border-gray-300 rounded-md"
          @change="applyFilters"
        >
          <option value="">All Stock Status</option>
          <option value="ok">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>
      </div>
    </div>

    <div v-if="itemsStore.loading" class="flex justify-center py-12">
      <div
        class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"
      ></div>
    </div>

    <div v-else class="bg-white rounded-lg shadow overflow-hidden">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th
              class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
            >
              Name
            </th>
            <th
              class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
            >
              Location
            </th>
            <th
              class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
            >
              Weight
            </th>
            <th
              class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
            >
              Amount
            </th>
            <th
              class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
            >
              Status
            </th>
            <th
              class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider"
            >
              Actions
            </th>
          </tr>
        </thead>
        <tbody class="bg-white divide-y divide-gray-200">
          <tr v-for="item in itemsStore.items" :key="item.id">
            <td class="px-6 py-4 whitespace-nowrap">
              <div class="text-sm font-medium text-gray-900">{{ item.name }}</div>
              <div v-if="item.subtype" class="text-sm text-gray-500">
                {{ item.subtype }}
              </div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
              {{ item.location }}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
              {{ item.weight }}
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
              <div class="flex items-center space-x-2">
                <button
                  @click="updateAmount(item, -1)"
                  class="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200"
                >
                  -
                </button>
                <span class="text-sm font-medium">{{ item.amount }}</span>
                <button
                  @click="updateAmount(item, 1)"
                  class="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200"
                >
                  +
                </button>
              </div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
              <span
                :class="getStockClass(item)"
                class="px-2 py-1 text-xs font-medium rounded-full"
              >
                {{
                  item.amount === 0
                    ? "Out"
                    : item.minimum && item.amount <= item.minimum
                      ? "Low"
                      : "OK"
                }}
              </span>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
              <button
                @click="openEditModal(item)"
                class="text-blue-600 hover:text-blue-900 mr-4"
              >
                Edit
              </button>
              <button
                @click="deleteItem(item.id!)"
                class="text-red-600 hover:text-red-900"
              >
                Delete
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <div
        v-if="itemsStore.items.length === 0"
        class="text-center py-12 text-gray-500"
      >
        No items found
      </div>
    </div>

    <div
      v-if="showModal"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
    >
      <div class="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
        <h2 class="text-xl font-bold mb-4">
          {{ editingItem ? "Edit Item" : "Add Item" }}
        </h2>

        <form @submit.prevent="saveItem" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700">Name</label>
            <input
              v-model="form.name"
              type="text"
              required
              class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700">Weight</label>
            <input
              v-model="form.weight"
              type="text"
              required
              placeholder="e.g., 500g, 1L"
              class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700">Subtype</label>
            <input
              v-model="form.subtype"
              type="text"
              placeholder="Optional"
              class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700">Location</label>
            <select
              v-model="form.locationId"
              required
              class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option
                v-for="loc in locationsStore.locations"
                :key="loc.id"
                :value="loc.id"
              >
                {{ loc.name }}
              </option>
            </select>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700">Amount</label>
              <input
                v-model.number="form.amount"
                type="number"
                min="0"
                class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700"
                >Minimum</label
              >
              <input
                v-model.number="form.minimum"
                type="number"
                min="0"
                class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
          </div>

          <div class="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              @click="showModal = false"
              class="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              {{ editingItem ? "Save" : "Create" }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
