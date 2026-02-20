import { api } from "./api";
import "./components/navbar.js";
import $ from "jquery";
import { initI18n } from "./i18n/index.js";
import { initTheme } from "./lib/utils.js";
import { redirect } from "./router.js";

$(async () => {
  initTheme();

  try {
    await initI18n();
  } catch (error) {
    console.error("Failed to initialize i18n:", error);
  }

  const isAuthPage = window.location.pathname.includes("login.html") || window.location.pathname.includes("register.html");

  if (!isAuthPage) {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      redirect("authLogin");
      return;
    }
  }
});

export { api };
export { getCurrentUser } from "./components/navbar.js";
