import { defineStore } from "pinia";
import { computed, ref } from "vue";
import type { paths } from "@/api/schema";

type ProfileUser = paths["/auth/profile"]["get"]["responses"]["200"]["content"]["application/json"]["user"];

export const useAuthStore = defineStore("auth", () => {
  const accessToken = ref<string | null>(localStorage.getItem("accessToken"));
  const user = ref<ProfileUser | null>(null);

  const isLoggedIn = computed(() => !!accessToken.value);
  const isAdmin = computed(() => user.value?.role === "ADMIN");

  function setAuth(token: string, userData?: ProfileUser) {
    accessToken.value = token;
    localStorage.setItem("accessToken", token);
    if (userData) {
      user.value = userData;
    }
  }

  function setUser(userData: ProfileUser) {
    user.value = userData;
  }

  function clearAuth() {
    accessToken.value = null;
    user.value = null;
    localStorage.removeItem("accessToken");
  }

  return {
    accessToken,
    user,
    isLoggedIn,
    isAdmin,
    setAuth,
    setUser,
    clearAuth,
  };
});
