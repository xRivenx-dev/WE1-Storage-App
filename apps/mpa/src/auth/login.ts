import $ from "jquery";
import { api } from "../api";
import { showAlert } from "../lib/utils.ts";
import { redirect } from "../router.ts";

$(() => {
  $("#loginForm").on("submit", async (e) => {
    e.preventDefault();

    const email = $("#email").val() as string;
    const password = $("#password").val() as string;

    try {
      await api.login(email, password);
      showAlert("Login successful!", "success");

      redirect("main", 1000);
    } catch (error) {
      showAlert(error instanceof Error ? error.message : "Login failed", "error");
    }
  });

  api.users.isFirstUser().then((firstUser) => {
    if (firstUser.isFirstUser) {
      redirect("authRegister");
    }
  });

  loadOAuthProviders();
});

async function loadOAuthProviders() {
  try {
    const { providers } = await api.getOAuthProviders();
    const $oauthContainer = $("#oauth-providers");

    if (providers.length === 0 || !$oauthContainer.length) {
      return;
    }

    providers.forEach((provider) => {
      $(`#oauth-${provider}`).removeClass("hidden");
      $(`#oauth-${provider}`).attr("href", api.getOAuthLoginUrl(provider, "login"));
    });

    const visibleButtons = $oauthContainer.find("a:not(.hidden)");
    if (visibleButtons.length > 0) {
      $oauthContainer.removeClass("hidden");
    }
  } catch (error) {
    console.error("Failed to load OAuth providers:", error);
  }
}
