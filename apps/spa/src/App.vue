<script setup lang="ts">
import { RouterView } from "vue-router";
import NavBar from "./components/NavBar.vue";
import { useAuthStore } from "./stores/auth";

const authStore = useAuthStore();
</script>

<template>
  <div class="min-h-screen bg-gray-100">
    <NavBar v-if="authStore.isLoggedIn" />
    <main class="container mx-auto px-4 py-8">
      <RouterView />
    </main>
  </div>
</template>
