import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/login",
      name: "login",
      component: () => import("@/views/LoginView.vue"),
      meta: { guest: true },
    },
    {
      path: "/register",
      name: "register",
      component: () => import("@/views/RegisterView.vue"),
      meta: { guest: true },
    },
    {
      path: "/oauth-callback",
      name: "oauth-callback",
      component: () => import("@/views/OAuthCallbackView.vue"),
    },
    {
      path: "/",
      name: "dashboard",
      component: () => import("@/views/DashboardView.vue"),
      meta: { requiresAuth: true },
    },
    {
      path: "/items",
      name: "items",
      component: () => import("@/views/ItemsView.vue"),
      meta: { requiresAuth: true },
    },
    {
      path: "/locations",
      name: "locations",
      component: () => import("@/views/LocationsView.vue"),
      meta: { requiresAuth: true },
    },
    {
      path: "/shopping",
      name: "shopping",
      component: () => import("@/views/ShoppingView.vue"),
      meta: { requiresAuth: true },
    },
    {
      path: "/settings",
      name: "settings",
      component: () => import("@/views/SettingsView.vue"),
      meta: { requiresAuth: true },
    },
  ],
});

router.beforeEach((to, _from, next) => {
  const authStore = useAuthStore();

  if (to.meta.requiresAuth && !authStore.isLoggedIn) {
    next({ name: "login" });
  } else if (to.meta.guest && authStore.isLoggedIn) {
    next({ name: "dashboard" });
  } else {
    next();
  }
});

export default router;
