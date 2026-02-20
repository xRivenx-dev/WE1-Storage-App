import $ from "jquery";

interface Item {
  minimum?: number;
  amount: number;
}

export function showAlert(message: string, type: "success" | "error" | "warning" = "success"): void {
  const colors = {
    success: "bg-green-500",
    error: "bg-red-500",
    warning: "bg-yellow-500",
  };

  const icons = {
    success: "✓",
    error: "✗",
    warning: "!",
  };

  const $alert = $(`
    <div class="fixed top-4 right-4 ${colors[type]} text-white px-6 py-4 rounded-lg shadow-lg z-50 animate-fade-in">
      <div class="flex items-center gap-3">
        <span class="text-xl">${icons[type]}</span>
        <span>${message}</span>
      </div>
    </div>
  `);

  $("body").append($alert);

  setTimeout(() => {
    $alert.css({ opacity: 0, transition: "opacity 0.3s" });
    setTimeout(() => $alert.remove(), 300);
  }, 3000);
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getLowStockItems(items: Item[]): Item[] {
  return items.filter((item) => item.minimum !== undefined && item.amount <= item.minimum);
}

export function isDarkMode(): boolean {
  return $("html").hasClass("dark");
}

export function toggleDarkMode(): void {
  $("html").toggleClass("dark");
  console.log(isDarkMode());
  localStorage.setItem("darkMode", String(isDarkMode()));
}

export function initTheme(): void {
  const savedDarkMode = localStorage.getItem("darkMode");

  if (savedDarkMode === "true") {
    $("html").addClass("dark");
  }
}

export function escapeHtml(unsafe: string): string {
  return unsafe.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

export function cloneTemplate(id: string): JQuery<HTMLElement> {
  const template = document.getElementById(id) as HTMLTemplateElement;
  const clone = template.content.cloneNode(true) as DocumentFragment;
  return $(clone.firstElementChild as HTMLElement);
}
