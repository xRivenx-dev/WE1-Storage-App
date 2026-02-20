import $ from "jquery";
import { type UserSettings as ApiUserSettings, api, type OAuthProvider } from "../api";
import { changeLanguage } from "../i18n/index.js";
import { escapeHtml, isDarkMode, showAlert, toggleDarkMode } from "../lib/utils.ts";

const PROVIDER_CONFIG: Record<OAuthProvider, { name: string; bgClass: string; iconUrl: string }> = {
  github: {
    name: "GitHub",
    bgClass: "bg-gray-100 dark:bg-gray-700",
    iconUrl: "https://cdn.jsdelivr.net/gh/selfhst/icons@main/svg/github.svg",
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

interface Settings extends ApiUserSettings {
  language: string;
}

const settings: Settings = {
  lowStockNotify: true,
  emailNotify: false,
  language: "en",
};

async function loadSettings(): Promise<void> {
  try {
    const userSettings = await api.getUserSettings();
    settings.lowStockNotify = userSettings.lowStockNotify;
    settings.emailNotify = userSettings.emailNotify;
  } catch {
    settings.lowStockNotify = true;
    settings.emailNotify = false;
  }

  const saved = localStorage.getItem("settings");
  if (saved) {
    const localSettings = JSON.parse(saved);
    settings.language = localSettings.language || "en";
  }
}

async function saveNotificationSettings(): Promise<void> {
  try {
    await api.updateUserSettings({
      lowStockNotify: settings.lowStockNotify,
      emailNotify: settings.emailNotify,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save notification settings";
    showAlert(message, "error");
    throw err;
  }
}

function saveLanguageSettings(): void {
  localStorage.setItem("settings", JSON.stringify({ language: settings.language }));
}

function updateToggle(buttonId: string, enabled: boolean): void {
  const $button = $(`#${buttonId}`);
  if (!$button.length) return;

  const $span = $button.find("span");
  if (enabled) {
    $button.removeClass("bg-gray-200").addClass("bg-primary-600");
    $span.removeClass("translate-x-1").addClass("translate-x-6");
  } else {
    $button.removeClass("bg-primary-600").addClass("bg-gray-200");
    $span.removeClass("translate-x-6").addClass("translate-x-1");
  }
}

async function loadProfile(): Promise<void> {
  try {
    const response = await api.getProfile();
    const $profileInfo = $("#profileInfo");
    if ($profileInfo.length) {
      $profileInfo.html(`
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 bg-primary-100 dark:bg-primary-900 rounded-full flex items-center justify-center">
            <span class="text-xl font-bold text-primary-600">${escapeHtml(response.user.name.charAt(0).toUpperCase())}</span>
          </div>
          <div>
            <p class="font-medium text-gray-900 dark:text-white">${escapeHtml(response.user.name)}</p>
            <p class="text-sm text-gray-500 dark:text-gray-400">${escapeHtml(response.user.email)}</p>
            <span class="inline-block px-2 py-1 text-xs font-semibold rounded mt-1 ${response.user.role === "ADMIN" ? "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" : "bg-gray-100 text-gray-800 dark:bg-gray-600 dark:text-gray-200"}">${response.user.role}</span>
          </div>
        </div>
      `);
    }
  } catch {
    $("#profileInfo").html('<p class="text-red-500">Failed to load profile</p>');
  }
}

async function loadOAuthAccounts(): Promise<void> {
  const $container = $("#oauth-accounts-container");
  if (!$container.length) return;

  try {
    const [providersResponse, accountsResponse] = await Promise.all([api.getOAuthProviders(), api.getMyOAuthAccounts()]);

    const availableProviders = providersResponse.providers;
    const linkedAccounts = accountsResponse.accounts;
    const linkedProviderSet = new Set(linkedAccounts.map((a) => a.provider));

    if (availableProviders.length === 0) {
      $container.html('<p class="text-gray-500 dark:text-gray-400">No OAuth providers configured.</p>');
      return;
    }

    let html = '<div class="space-y-3">';

    for (const provider of availableProviders) {
      const config = PROVIDER_CONFIG[provider];
      const isLinked = linkedProviderSet.has(provider);
      const account = linkedAccounts.find((a) => a.provider === provider);

      html += `
        <div class="flex items-center justify-between p-3 rounded-lg border border-gray-200 dark:border-gray-600">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-lg flex items-center justify-center ${config.bgClass}">
              <img src="${config.iconUrl}" alt="${config.name}" class="w-6 h-6" />
            </div>
            <div>
              <p class="font-medium text-gray-900 dark:text-white">${config.name}</p>
              ${isLinked && account ? `<p class="text-xs text-gray-500 dark:text-gray-400">Linked ${new Date(account.linkedAt).toLocaleDateString()}</p>` : '<p class="text-xs text-gray-500 dark:text-gray-400">Not connected</p>'}
            </div>
          </div>
          ${
            isLinked
              ? `<button type="button" data-unlink="${provider}" class="px-4 py-2 text-sm font-medium text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 border border-red-300 dark:border-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">Unlink</button>`
              : `<a href="${api.getOAuthLoginUrl(provider, "link")}" class="px-4 py-2 text-sm font-medium text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300 border border-primary-300 dark:border-primary-600 rounded-lg hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors">Link</a>`
          }
        </div>
      `;
    }

    html += "</div>";
    $container.html(html);

    $container.find("[data-unlink]").on("click", async function () {
      const provider = $(this).data("unlink") as OAuthProvider;
      await handleUnlinkOAuth(provider);
    });
  } catch {
    $container.html('<p class="text-red-500">Failed to load connected accounts</p>');
  }
}

async function handleUnlinkOAuth(provider: OAuthProvider): Promise<void> {
  const config = PROVIDER_CONFIG[provider];
  const confirmed = confirm(`Are you sure you want to unlink your ${config.name} account?`);
  if (!confirmed) return;

  try {
    await api.unlinkOAuthAccount(provider);
    showAlert(`${config.name} account unlinked`, "success");
    await loadOAuthAccounts();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to unlink account";
    showAlert(message, "error");
  }
}

function checkOAuthLinkSuccess(): void {
  const params = new URLSearchParams(window.location.search);
  const linkedProvider = params.get("oauth_linked") as OAuthProvider | null;

  if (linkedProvider && PROVIDER_CONFIG[linkedProvider]) {
    showAlert(`${PROVIDER_CONFIG[linkedProvider].name} account linked successfully`, "success");
    const url = new URL(window.location.href);
    url.searchParams.delete("oauth_linked");
    window.history.replaceState({}, "", url.pathname);
  }
}

$(() => {
  loadSettings().then(() => {
    updateToggle("lowStockNotify", settings.lowStockNotify);
    updateToggle("emailNotify", settings.emailNotify);

    const $languageSelect = $("#language");
    if ($languageSelect.length) {
      $languageSelect.val(settings.language);
    }

    loadProfile();
    loadOAuthAccounts();
    checkOAuthLinkSuccess();
  });

  $("#themeToggle").on("click", () => {
    toggleDarkMode();
    showAlert(`Theme changed to ${isDarkMode() ? "dark" : "light"} mode`, "success");
  });

  $("#lowStockNotify").on("click", async () => {
    settings.lowStockNotify = !settings.lowStockNotify;
    updateToggle("lowStockNotify", settings.lowStockNotify);
    try {
      await saveNotificationSettings();
      showAlert(settings.lowStockNotify ? "Low stock alerts enabled" : "Low stock alerts disabled", "success");
    } catch {
      settings.lowStockNotify = !settings.lowStockNotify;
      updateToggle("lowStockNotify", settings.lowStockNotify);
    }
  });

  $("#emailNotify").on("click", async () => {
    settings.emailNotify = !settings.emailNotify;
    updateToggle("emailNotify", settings.emailNotify);
    try {
      await saveNotificationSettings();
      showAlert(settings.emailNotify ? "Email notifications enabled" : "Email notifications disabled", "success");
    } catch {
      settings.emailNotify = !settings.emailNotify;
      updateToggle("emailNotify", settings.emailNotify);
    }
  });

  $("#language").on("change", function () {
    settings.language = $(this).val() as string;
    saveLanguageSettings();
    changeLanguage(settings.language);
    showAlert("Language preference saved", "success");
  });
});
