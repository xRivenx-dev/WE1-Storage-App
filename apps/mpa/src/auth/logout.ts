import { api } from "../api";
import { redirect } from "../router";

(async () => {
  try {
    await api.logout();
  } catch (error) {
    console.error("Logout error:", error);
  }

  localStorage.clear();

  redirect("authLogin", 1500);
})();
