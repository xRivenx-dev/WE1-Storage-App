import $ from "jquery";
import { api } from "../api";
import { redirect } from "../router";

$(() => {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const error = params.get("error");

  const $loading = $("#loading");
  const $error = $("#error");
  const $success = $("#success");
  const $errorMessage = $("#errorMessage");

  if (error) {
    $loading.addClass("hidden");
    $error.removeClass("hidden");
    $errorMessage.text(error);
    return;
  }

  if (token) {
    api.handleOAuthCallback(token);
    $loading.addClass("hidden");
    $success.removeClass("hidden");

    redirect("main", 1500);
    return;
  }

  $loading.addClass("hidden");
  $error.removeClass("hidden");
  $errorMessage.text("No authentication data received.");
});
