<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { client } from "@/api/client";
import { useAuthStore } from "@/stores/auth";

const router = useRouter();
const authStore = useAuthStore();

const error = ref("");
const loading = ref(true);

onMounted(async () => {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const errorParam = params.get("error");

  if (errorParam) {
    error.value = decodeURIComponent(errorParam);
    loading.value = false;
    return;
  }

  if (!token) {
    error.value = "No token received";
    loading.value = false;
    return;
  }

  authStore.setAuth(token);

  try {
    const { data, error: apiError } = await client.GET("/auth/profile");
    if (apiError) {
      error.value = "Failed to fetch profile";
      authStore.clearAuth();
      loading.value = false;
      return;
    }

    if (data) {
      authStore.setUser(data.user);
      router.push({ name: "dashboard" });
    }
  } catch {
    error.value = "An error occurred";
    authStore.clearAuth();
    loading.value = false;
  }
});
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-gray-100">
    <div class="max-w-md w-full space-y-8 p-8 bg-white rounded-lg shadow">
      <div v-if="loading" class="text-center">
        <div
          class="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"
        ></div>
        <p class="mt-4 text-gray-600">Completing authentication...</p>
      </div>

      <div v-else-if="error" class="text-center">
        <div class="text-red-600 mb-4">{{ error }}</div>
        <RouterLink
          to="/login"
          class="text-blue-600 hover:text-blue-500 font-medium"
        >
          Return to login
        </RouterLink>
      </div>
    </div>
  </div>
</template>
