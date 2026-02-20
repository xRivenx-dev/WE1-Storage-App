<script setup lang="ts">
import { onMounted, ref } from "vue";
import { client } from "@/api/client";
import { useAuthStore } from "@/stores/auth";

const authStore = useAuthStore();

const settings = ref({
  lowStockNotify: false,
  emailNotify: false,
});
const loading = ref(true);
const saving = ref(false);
const message = ref("");

onMounted(async () => {
  const { data } = await client.GET("/users/settings");
  if (data) {
    settings.value = data;
  }
  loading.value = false;
});

async function saveSettings() {
  saving.value = true;
  message.value = "";

  try {
    const { data, error } = await client.PUT("/users/settings", {
      body: settings.value,
    });

    if (error) {
      message.value = "Failed to save settings";
    } else if (data) {
      settings.value = data.settings;
      message.value = "Settings saved successfully";
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold text-gray-900 mb-6">Settings</h1>

    <div v-if="loading" class="flex justify-center py-12">
      <div
        class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"
      ></div>
    </div>

    <div v-else class="max-w-2xl">
      <div class="bg-white rounded-lg shadow p-6 mb-6">
        <h2 class="text-lg font-semibold text-gray-900 mb-4">
          Account Information
        </h2>
        <div class="space-y-3">
          <div>
            <span class="text-sm text-gray-500">Name:</span>
            <span class="ml-2 text-gray-900">{{ authStore.user?.name }}</span>
          </div>
          <div>
            <span class="text-sm text-gray-500">Email:</span>
            <span class="ml-2 text-gray-900">{{ authStore.user?.email }}</span>
          </div>
          <div>
            <span class="text-sm text-gray-500">Role:</span>
            <span class="ml-2 text-gray-900">{{ authStore.user?.role }}</span>
          </div>
        </div>
      </div>

      <div class="bg-white rounded-lg shadow p-6">
        <h2 class="text-lg font-semibold text-gray-900 mb-4">
          Notification Preferences
        </h2>

        <div
          v-if="message"
          :class="
            message.includes('Failed')
              ? 'bg-red-50 text-red-600'
              : 'bg-green-50 text-green-600'
          "
          class="p-3 rounded-md mb-4 text-sm"
        >
          {{ message }}
        </div>

        <form @submit.prevent="saveSettings" class="space-y-4">
          <div class="flex items-center">
            <input
              id="lowStockNotify"
              v-model="settings.lowStockNotify"
              type="checkbox"
              class="h-4 w-4 text-blue-600 border-gray-300 rounded"
            />
            <label for="lowStockNotify" class="ml-2 text-sm text-gray-700">
              Receive low stock notifications
            </label>
          </div>

          <div class="flex items-center">
            <input
              id="emailNotify"
              v-model="settings.emailNotify"
              type="checkbox"
              class="h-4 w-4 text-blue-600 border-gray-300 rounded"
            />
            <label for="emailNotify" class="ml-2 text-sm text-gray-700">
              Receive email notifications
            </label>
          </div>

          <div class="pt-4">
            <button
              type="submit"
              :disabled="saving"
              class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {{ saving ? "Saving..." : "Save Settings" }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
