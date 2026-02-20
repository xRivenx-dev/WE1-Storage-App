<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useItemsStore } from "@/stores/items";
import { useShoppingStore } from "@/stores/shopping";

const shoppingStore = useShoppingStore();
const itemsStore = useItemsStore();

const search = ref("");
const showAddModal = ref(false);
const selectedItemId = ref<number | null>(null);
const addAmount = ref(1);

onMounted(async () => {
  await Promise.all([shoppingStore.fetchItems(), itemsStore.fetchItems()]);
});

async function applySearch() {
  await shoppingStore.fetchItems({
    search: search.value || undefined,
  });
}

async function updateAmount(id: number, amount: number) {
  if (amount <= 0) {
    await shoppingStore.removeItem(id);
  } else {
    await shoppingStore.updateItem(id, amount);
  }
}

async function removeItem(id: number) {
  await shoppingStore.removeItem(id);
}

function openAddModal() {
  selectedItemId.value = itemsStore.items[0]?.id || null;
  addAmount.value = 1;
  showAddModal.value = true;
}

async function addToList() {
  if (selectedItemId.value) {
    await shoppingStore.addItem(selectedItemId.value, addAmount.value);
    showAddModal.value = false;
  }
}
</script>

<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold text-gray-900">Shopping List</h1>
      <button
        @click="openAddModal"
        class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
      >
        Add to List
      </button>
    </div>

    <div class="bg-white rounded-lg shadow p-4 mb-6">
      <input
        v-model="search"
        type="text"
        placeholder="Search shopping list..."
        class="w-full md:w-64 px-3 py-2 border border-gray-300 rounded-md"
        @input="applySearch"
      />
    </div>

    <div v-if="shoppingStore.loading" class="flex justify-center py-12">
      <div
        class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"
      ></div>
    </div>

    <div v-else class="bg-white rounded-lg shadow">
      <ul class="divide-y divide-gray-200">
        <li
          v-for="item in shoppingStore.items"
          :key="item.id"
          class="p-4 flex items-center justify-between"
        >
          <div>
            <span class="font-medium text-gray-900">{{ item.itemName }}</span>
            <span class="ml-2 text-sm text-gray-500">
              ({{ item.itemAmount }} in stock)
            </span>
          </div>
          <div class="flex items-center space-x-4">
            <div class="flex items-center space-x-2">
              <button
                @click="updateAmount(item.id, item.amount - 1)"
                class="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200"
              >
                -
              </button>
              <span class="w-8 text-center font-medium">{{ item.amount }}</span>
              <button
                @click="updateAmount(item.id, item.amount + 1)"
                class="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200"
              >
                +
              </button>
            </div>
            <button
              @click="removeItem(item.id)"
              class="text-red-600 hover:text-red-900"
            >
              Remove
            </button>
          </div>
        </li>
      </ul>

      <div
        v-if="shoppingStore.items.length === 0"
        class="text-center py-12 text-gray-500"
      >
        Your shopping list is empty
      </div>
    </div>

    <div
      v-if="showAddModal"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
    >
      <div class="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
        <h2 class="text-xl font-bold mb-4">Add to Shopping List</h2>

        <form @submit.prevent="addToList" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700">Item</label>
            <select
              v-model="selectedItemId"
              required
              class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option
                v-for="item in itemsStore.items"
                :key="item.id"
                :value="item.id"
              >
                {{ item.name }} ({{ item.location }})
              </option>
            </select>
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700">Amount</label>
            <input
              v-model.number="addAmount"
              type="number"
              min="1"
              required
              class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>

          <div class="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              @click="showAddModal = false"
              class="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Add
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
