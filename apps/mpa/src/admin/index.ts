import $ from "jquery";
import { api, type OAuthProvider, type PublicUser } from "../api";
import { cloneTemplate, escapeHtml } from "../lib/utils.js";
import { getCurrentUser } from "../main.js";
import { redirect } from "../router.js";

const PROVIDER_CONFIG: Record<OAuthProvider, { name: string; bgClass: string; iconUrl: string }> = {
  github: {
    name: "GitHub",
    bgClass: "bg-gray-100 dark:bg-gray-700",
    iconUrl: "https://cdn.jsdelivr.net/gh/selfhst/icons@main/svg/github-light.svg",
  },
  google: {
    name: "Google",
    bgClass: "bg-gray-100 dark:bg-gray-700",
    iconUrl: "https://cdn.jsdelivr.net/gh/selfhst/icons@main/svg/google.svg",
  },
  authentik: {
    name: "Authentik",
    bgClass: "bg-gray-100 dark:bg-gray-700",
    iconUrl: "https://cdn.jsdelivr.net/gh/selfhst/icons@main/svg/authentik.svg",
  },
};

function getOAuthIcons(providers: OAuthProvider[]): string {
  if (providers.length === 0) return '<span class="text-gray-300 dark:text-gray-600">-</span>';
  return providers
    .map(
      (p) =>
        `<span class="text-gray-600 dark:text-gray-300" title="${p}"><img src="${PROVIDER_CONFIG[p].iconUrl}" alt="${PROVIDER_CONFIG[p].name}" class="w-4 h-4" /></span>`,
    )
    .join("");
}

let users: PublicUser[] = [];

$(async () => {
  await new Promise((resolve) => setTimeout(resolve, 100));

  const currentUser = getCurrentUser();
  if (!currentUser || currentUser.role !== "ADMIN") {
    redirect("main");
    return;
  }

  await loadSettings();
  await loadUsers();

  bindEvents();
});

async function loadSettings(): Promise<void> {
  try {
    const settings = await api.getSettings();
    updateToggle(settings.signupEnabled);
  } catch (error) {
    console.error("Failed to load settings:", error);
  }
}

async function loadUsers(): Promise<void> {
  try {
    const response = await api.getUsers();
    users = response.users;
    renderUsers();
  } catch (error) {
    console.error("Failed to load users:", error);
    console.log(cloneTemplate("failedToLoadUser"));
    $("#usersTableBody").empty().append(cloneTemplate("failedToLoadUser"));
  }
}

function renderUsers(): void {
  const currentUser = getCurrentUser();

  if (users.length === 0) {
    $("#usersTableBody").empty().append(cloneTemplate("noUserFround"));
    return;
  }

  const rowss = users.map((user) => {
    const userRow = cloneTemplate("userRow");
    $(userRow).find("#userName").html(escapeHtml(user.name));
    $(userRow).find("#userEmail").html(escapeHtml(user.email));
    $(userRow).find("#userRole").html(user.role);
    if (user.role === "ADMIN") {
      $(userRow).find("#userRole").addClass("bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200");
    } else {
      $(userRow).find("#userRole").addClass("bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200");
    }
    $(userRow).find("#linkedOauth").html(getOAuthIcons(user.oauthProviders));

    if (user.id !== currentUser?.id) {
      const userDeleteButton = cloneTemplate("userDeleteButton");

      userDeleteButton.data("id", user.id);
      userDeleteButton.data("name", escapeHtml(user.name));
      $(userRow).find("#userActions").append(userDeleteButton);
    } else {
      const userCantDeleteButton = cloneTemplate("userCantDeleteButton");
      $(userRow).find("#userActions").append(userCantDeleteButton);
    }
    return userRow;
  });

  $("#usersTableBody").empty();
  $("#usersTableBody").append(rowss);
}

function updateToggle(enabled: boolean): void {
  const $toggle = $("#signupToggle");
  const $knob = $("#signupToggleKnob");

  if (enabled) {
    $toggle.removeClass("bg-gray-200").addClass("bg-primary-600");
    $knob.removeClass("translate-x-0").addClass("translate-x-5");
  } else {
    $toggle.removeClass("bg-primary-600").addClass("bg-gray-200");
    $knob.removeClass("translate-x-5").addClass("translate-x-0");
  }

  $toggle.attr("aria-checked", String(enabled));
}

function bindEvents(): void {
  $("#signupToggle").on("click", async () => {
    const currentState = $("#signupToggle").attr("aria-checked") === "true";
    const newState = !currentState;

    updateToggle(newState);

    try {
      await api.updateSettings({ signupEnabled: newState });
    } catch (error) {
      console.error("Failed to update settings:", error);
      updateToggle(currentState);
    }
  });

  $("#addUserBtn").on("click", () => {
    $("#userModalTitle").text("Add User");
    ($("#userForm")[0] as HTMLFormElement).reset();
    $("#userModal").removeClass("hidden");
  });

  $("#cancelUserBtn").on("click", () => {
    $("#userModal").addClass("hidden");
  });

  $("#userForm").on("submit", async (e) => {
    e.preventDefault();

    const name = $("input#userName").val() as string;
    const email = $("input#userEmail").val() as string;
    const password = $("input#userPassword").val() as string;

    try {
      console.log(name, email);
      await api.createUser({ name, email, password });
      $("#userModal").addClass("hidden");
      await loadUsers();
    } catch (error) {
      console.error("Failed to create user:", error);
      alert("Failed to create user. Email may already be in use.");
    }
  });

  $(document).on("click", ".reset-password-btn", function () {
    const id = $(this).data("id");
    const name = $(this).data("name");

    $("#resetPasswordUserId").val(id);
    $("#resetPasswordUser").text(`Reset password for ${name}`);
    $("#newPassword").val("");
    $("#resetPasswordModal").removeClass("hidden");
  });

  $("#cancelResetBtn").on("click", () => {
    $("#resetPasswordModal").addClass("hidden");
  });

  $("#resetPasswordForm").on("submit", async (e) => {
    e.preventDefault();

    const id = parseInt($("#resetPasswordUserId").val() as string, 10);
    const newPassword = $("#newPassword").val() as string;

    try {
      await api.resetUserPassword(id, newPassword);
      $("#resetPasswordModal").addClass("hidden");
      alert("Password reset successfully.");
    } catch (error) {
      console.error("Failed to reset password:", error);
      alert("Failed to reset password.");
    }
  });

  $(document).on("click", ".delete-user-btn", function () {
    const id = $(this).data("id");
    const name = $(this).data("name");

    $("#deleteUserId").val(id);
    $("#deleteUserName").text(`This will permanently delete "${name}".`);
    $("#deleteUserModal").removeClass("hidden");
  });

  $("#cancelDeleteUserBtn").on("click", () => {
    $("#deleteUserModal").addClass("hidden");
  });

  $("#confirmDeleteUserBtn").on("click", async () => {
    const id = parseInt($("#deleteUserId").val() as string, 10);

    try {
      await api.deleteUser(id);
      $("#deleteUserModal").addClass("hidden");
      await loadUsers();
    } catch (error) {
      console.error("Failed to delete user:", error);
      alert("Failed to delete user.");
    }
  });

  $("#userModal, #resetPasswordModal, #deleteUserModal").on("click", function (e) {
    if (e.target === this) {
      $(this).addClass("hidden");
    }
  });
}
