import $ from "jquery";
import { api, type User } from "../api";
import { redirect } from "../router";
import { toggleDarkMode } from "../lib/utils";

const NAV_LINKS = [
  { href: "/index.html", label: "Dashboard", id: "dashboard" },
  { href: "/html/items/index.html", label: "Items", id: "items" },
  { href: "/html/shopping/index.html", label: "Shopping List", id: "shopping" },
  { href: "/html/lowstock/index.html", label: "Low Stock", id: "lowstock" },
  { href: "/html/audit/index.html", label: "Audit Log", id: "audit" },
  { href: "/html/locations/index.html", label: "Locations", id: "locations" },
];

const MOON_SVG = `<svg class="w-5 h-5 text-gray-600 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
</svg>`;

let currentUser: User | null = null;

export function getCurrentUser(): User | null {
  return currentUser;
}

function escapeHtml(text: string): string {
  return $("<div>").text(text).html() || "";
}

class StorageNavbar extends HTMLElement {
  private activeLink: string = "";

  connectedCallback() {
    this.activeLink = this.getAttribute("active") || "";
    this.render();
    this.initProfile();
  }

  private render() {
    const navLinksHtml = NAV_LINKS.map((link) => {
      console.log(link.id, this.activeLink);
      const isActive = link.id === this.activeLink;
      const classes = isActive ? "text-primary-600 font-medium" : "text-gray-600 dark:text-gray-300 hover:text-primary-600 transition-colors";
      return `<a href="${link.href}" class="${classes}">${link.label}</a>`;
    }).join("");

    this.innerHTML = `
      <nav class="bg-white dark:bg-gray-800 shadow-lg sticky top-0 z-50">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex justify-between h-16">
            <div class="flex items-center">
              <a href="/index.html" class="flex items-center gap-2">
                <img src="/favicon.svg" alt="Storage App" class="w-8 h-8" />
                <span class="text-xl font-bold text-gray-900 dark:text-white">Storage App</span>
              </a>
            </div>
            <div class="hidden md:flex items-center gap-6">
              ${navLinksHtml}
            </div>
            <div class="flex items-center gap-4" id="navActions">
              <button id="darkModeToggle" class="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                ${MOON_SVG}
              </button>
            </div>
          </div>
        </div>
      </nav>
    `;

    $(this)
      .find("#darkModeToggle")
      .on("click", () => {
        toggleDarkMode();
      });
  }

  private async initProfile() {
    try {
      const { user } = await api.getProfile();
      currentUser = user;
      this.renderProfileDropdown(user);
    } catch {
      currentUser = null;
    }
  }

  private renderProfileDropdown(user: User) {
    const $navActions = $(this).find("#navActions");
    if (!$navActions.length) return;

    const isAdmin = user.role === "ADMIN";
    const adminLink = isAdmin
      ? `<a href="/html/admin/index.html" class="block px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700">Admin Settings</a>`
      : "";

    const dropdownHtml = `
      <div class="relative" id="profileDropdown">
        <button type="button" id="profileBtn" class="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
          <div class="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white font-semibold text-sm">
            ${user.name.charAt(0).toUpperCase()}
          </div>
          <span class="text-gray-700 dark:text-gray-200 font-medium hidden sm:inline">${escapeHtml(user.name)}</span>
          <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        <div id="profileMenu" class="absolute right-0 mt-2 w-56 max-w-[calc(100vw-2rem)] bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 hidden z-50">
          <div class="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
            <p class="text-sm font-medium text-gray-900 dark:text-white truncate">${escapeHtml(user.name)}</p>
            <p class="text-sm text-gray-500 dark:text-gray-400 truncate">${escapeHtml(user.email)}</p>
            <span class="inline-block mt-1 px-2 py-0.5 text-xs font-medium rounded ${isAdmin ? "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" : "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200"}">${user.role}</span>
          </div>
          <div class="py-1">
            <a href="/html/settings/index.html" class="block px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700">Settings</a>
            ${adminLink}
          </div>
          <div class="border-t border-gray-200 dark:border-gray-700 py-1">
            <button type="button" id="logoutBtn" class="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-gray-700">Logout</button>
          </div>
        </div>
      </div>
    `;

    $navActions.append(dropdownHtml);

    const $dropdownContainer = $(this).find("#profileDropdown");
    const $profileBtn = $dropdownContainer.find("#profileBtn");
    const $profileMenu = $dropdownContainer.find("#profileMenu");
    const $logoutBtn = $dropdownContainer.find("#logoutBtn");

    $profileBtn.on("click", (e) => {
      e.stopPropagation();
      $profileMenu.toggleClass("hidden");
    });

    $(document).on("click", (e) => {
      const target = e.target as unknown as Element;
      if (!$dropdownContainer.is(target) && !$dropdownContainer.has(target).length) {
        $profileMenu.addClass("hidden");
      }
    });

    $logoutBtn.on("click", async () => {
      try {
        await api.logout();
      } catch {
        localStorage.removeItem("accessToken");
      }
      redirect("authLogin");
    });
  }
}

customElements.define("storage-navbar", StorageNavbar);

export { StorageNavbar };
