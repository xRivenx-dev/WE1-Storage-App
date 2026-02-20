<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { client } from "@/api/client";
import { useAuthStore } from "@/stores/auth";

const router = useRouter();
const authStore = useAuthStore();

const name = ref("");
const email = ref("");
const password = ref("");
const error = ref("");
const loading = ref(false);
const signupEnabled = ref(true);
const oauthProviders = ref<string[]>([]);

const API_BASE = window.__CONFIG__?.API_BASE || "http://localhost:3000";

onMounted(async () => {
  const [settingsRes, providersRes] = await Promise.all([client.GET("/settings"), client.GET("/oauth/providers")]);

  if (settingsRes.data) {
    signupEnabled.value = settingsRes.data.signupEnabled;
  }
  if (providersRes.data) {
    oauthProviders.value = providersRes.data.providers;
  }
});

async function register() {
  error.value = "";
  loading.value = true;

  try {
    const { error: apiError } = await client.POST("/users", {
      body: {
        name: name.value,
        email: email.value,
        password: password.value,
        lowStockNotify: false,
        emailNotify: false,
      },
    });

    if (apiError) {
      error.value = apiError.message || "Registration failed";
      return;
    }

    const { data: loginData } = await client.POST("/auth", {
      body: { email: email.value, password: password.value },
    });

    if (loginData) {
      authStore.setAuth(loginData.accessToken);
      const { data: profileData } = await client.GET("/auth/profile");
      if (profileData) {
        authStore.setUser(profileData.user);
      }
      router.push({ name: "dashboard" });
    }
  } finally {
    loading.value = false;
  }
}

function oauthSignup(provider: string) {
  window.location.href = `${API_BASE}/oauth/${provider}?mode=signup`;
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-gray-100">
    <div class="max-w-md w-full space-y-8 p-8 bg-white rounded-lg shadow">
      <div>
        <h2 class="text-center text-3xl font-bold text-gray-900">
          Create account
        </h2>
      </div>

      <div
        v-if="!signupEnabled"
        class="bg-yellow-50 text-yellow-700 p-4 rounded-md"
      >
        Registration is currently disabled. Please contact an administrator.
      </div>

      <form v-else @submit.prevent="register" class="space-y-6">
        <div v-if="error" class="bg-red-50 text-red-600 p-3 rounded-md text-sm">
          {{ error }}
        </div>

        <div>
          <label for="name" class="block text-sm font-medium text-gray-700">
            Name
          </label>
          <input
            id="name"
            v-model="name"
            type="text"
            required
            class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          />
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
            minlength="8"
            class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <button
          type="submit"
          :disabled="loading"
          class="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
        >
          {{ loading ? "Creating account..." : "Create account" }}
        </button>
      </form>

      <div v-if="oauthProviders.length > 0 && signupEnabled" class="mt-6">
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
            @click="oauthSignup(provider)"
            class="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            {{ provider.charAt(0).toUpperCase() + provider.slice(1) }}
          </button>
        </div>
      </div>

      <p class="text-center text-sm text-gray-600">
        Already have an account?
        <RouterLink to="/login" class="text-blue-600 hover:text-blue-500">
          Sign in
        </RouterLink>
      </p>
    </div>
  </div>
</template>
