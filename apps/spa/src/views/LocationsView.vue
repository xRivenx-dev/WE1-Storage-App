<script setup lang="ts">
import { onMounted, ref } from "vue";
import type { components } from "@/api/schema";
import { useLocationsStore } from "@/stores/locations";

type Location = components["schemas"]["Location"];

const locationsStore = useLocationsStore();

const showModal = ref(false);
const editingLocation = ref<Location | null>(null);
const error = ref("");

const form = ref({
  name: "",
  description: "",
});

onMounted(async () => {
  await locationsStore.fetchLocations();
});

function openCreateModal() {
  editingLocation.value = null;
  form.value = { name: "", description: "" };
  error.value = "";
  showModal.value = true;
}

function openEditModal(location: Location) {
  editingLocation.value = location;
  form.value = {
    name: location.name,
    description: location.description || "",
  };
  error.value = "";
  showModal.value = true;
}

async function saveLocation() {
  error.value = "";
  try {
    const locationData = {
      name: form.value.name,
      description: form.value.description || null,
    };

    if (editingLocation.value) {
      await locationsStore.updateLocation(editingLocation.value.id, locationData);
    } else {
      await locationsStore.createLocation(locationData);
    }

    showModal.value = false;
  } catch (e) {
    error.value = "Failed to save location";
  }
}

async function deleteLocation(id: number) {
  if (confirm("Are you sure you want to delete this location?")) {
    try {
      await locationsStore.deleteLocation(id);
    } catch (e) {
      alert("Cannot delete location. It may be in use by items.");
    }
  }
}
</script>

<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold text-gray-900">Locations</h1>
      <button
        @click="openCreateModal"
        class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
      >
        Add Location
      </button>
    </div>

    <div v-if="locationsStore.loading" class="flex justify-center py-12">
      <div
        class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"
      ></div>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div
        v-for="location in locationsStore.locations"
        :key="location.id"
        class="bg-white rounded-lg shadow p-6"
      >
        <div class="flex justify-between items-start">
          <div>
            <h3 class="text-lg font-semibold text-gray-900">
              {{ location.name }}
            </h3>
            <p v-if="location.description" class="mt-1 text-sm text-gray-500">
              {{ location.description }}
            </p>
          </div>
          <div class="flex space-x-2">
            <button
              @click="openEditModal(location)"
              class="text-blue-600 hover:text-blue-900"
            >
              Edit
            </button>
            <button
              @click="deleteLocation(location.id)"
              class="text-red-600 hover:text-red-900"
            >
              Delete
            </button>
          </div>
        </div>
      </div>

      <div
        v-if="locationsStore.locations.length === 0"
        class="col-span-full text-center py-12 text-gray-500"
      >
        No locations found. Create one to get started.
      </div>
    </div>

    <div
      v-if="showModal"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
    >
      <div class="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
        <h2 class="text-xl font-bold mb-4">
          {{ editingLocation ? "Edit Location" : "Add Location" }}
        </h2>

        <form @submit.prevent="saveLocation" class="space-y-4">
          <div v-if="error" class="bg-red-50 text-red-600 p-3 rounded-md text-sm">
            {{ error }}
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700">Name</label>
            <input
              v-model="form.name"
              type="text"
              required
              placeholder="e.g., Fridge, Pantry"
              class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700"
              >Description</label
            >
            <textarea
              v-model="form.description"
              rows="3"
              placeholder="Optional description"
              class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
            ></textarea>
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
              {{ editingLocation ? "Save" : "Create" }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
