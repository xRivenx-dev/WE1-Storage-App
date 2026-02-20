import $ from "jquery";
import { api } from "../api";
import { showAlert } from "../lib/utils.ts";
import { redirect } from "../router.ts";

$(() => {
  $("#registerForm").on("submit", async (e) => {
    e.preventDefault();

    const name = $("#name").val() as string;
    const email = $("#email").val() as string;
    const password = $("#password").val() as string;

    try {
      const response = await api.createUser({ name, email, password });

      console.log(response.message);

      if (!response.message) {
        throw new Error("Registration failed");
      }

      showAlert("Registration successful! Please login.", "success");

      redirect("authLogin", 1500);
    } catch (error) {
      if (error.message === "Signup disabled!") {
        return showAlert("Registration disabled.", "error");
      }
      showAlert("Registration failed. Please try again.", "error");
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
    });

    const visibleButtons = $oauthContainer.find("a:not(.hidden)");
    if (visibleButtons.length > 0) {
      $oauthContainer.removeClass("hidden");
    }
  } catch (error) {
    console.error("Failed to load OAuth providers:", error);
  }
}
