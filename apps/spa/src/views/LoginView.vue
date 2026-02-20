<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { client } from "@/api/client";
import { useAuthStore } from "@/stores/auth";

const router = useRouter();
const authStore = useAuthStore();

const email = ref("");
const password = ref("");
const error = ref("");
const loading = ref(false);
const oauthProviders = ref<string[]>([]);

const API_BASE = window.__CONFIG__?.API_BASE || "http://localhost:3000";

onMounted(async () => {
  const { data } = await client.GET("/oauth/providers");
  if (data) {
    oauthProviders.value = data.providers;
  }
});

async function login() {
  error.value = "";
  loading.value = true;

  try {
    const { data, error: apiError } = await client.POST("/auth", {
      body: { email: email.value, password: password.value },
    });

    if (apiError) {
      error.value = apiError.message || "Login failed";
      return;
    }

    if (data) {
      authStore.setAuth(data.accessToken);
      await fetchProfile();
      router.push({ name: "dashboard" });
    }
  } finally {
    loading.value = false;
  }
}

async function fetchProfile() {
  const { data } = await client.GET("/auth/profile");
  if (data) {
    authStore.setUser(data.user);
  }
}

function oauthLogin(provider: string) {
  window.location.href = `${API_BASE}/oauth/${provider}?mode=login`;
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-gray-100">
    <div class="max-w-md w-full space-y-8 p-8 bg-white rounded-lg shadow">
      <div>
        <h2 class="text-center text-3xl font-bold text-gray-900">Sign in</h2>
      </div>

      <form @submit.prevent="login" class="space-y-6">
        <div v-if="error" class="bg-red-50 text-red-600 p-3 rounded-md text-sm">
          {{ error }}
        </div>

        <div>
          <label for="email" class="block text-sm font-medium text-gray-700">
            Email
          </label>
          <input
            id="email"
            v-model="email"
            type="email"
            required
            class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label for="password" class="block text-sm font-medium text-gray-700">
            Password
          </label>
          <input
            id="password"
            v-model="password"
            type="password"
            required
            class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <button
          type="submit"
          :disabled="loading"
          class="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
        >
          {{ loading ? "Signing in..." : "Sign in" }}
        </button>
      </form>

      <div v-if="oauthProviders.length > 0" class="mt-6">
        <div class="relative">
          <div class="absolute inset-0 flex items-center">
            <div class="w-full border-t border-gray-300"></div>
          </div>
          <div class="relative flex justify-center text-sm">
            <span class="px-2 bg-white text-gray-500">Or continue with</span>
          </div>
        </div>

        <div class="mt-6 grid grid-cols-1 gap-3">
          <button
            v-for="provider in oauthProviders"
            :key="provider"
            @click="oauthLogin(provider)"
            class="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            {{ provider.charAt(0).toUpperCase() + provider.slice(1) }}
          </button>
        </div>
      </div>

      <p class="text-center text-sm text-gray-600">
        Don't have an account?
        <RouterLink to="/register" class="text-blue-600 hover:text-blue-500">
          Sign up
        </RouterLink>
      </p>
    </div>
  </div>
</template>
