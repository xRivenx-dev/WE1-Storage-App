import $ from "jquery";
import { api, type Item } from "../api";
import { cloneTemplate, showAlert } from "../lib/utils.ts";

let lowStockItems: Item[] = [];

async function loadLowStockItems(): Promise<void> {
  try {
    const response = await api.getItems();
    lowStockItems = response.items.filter((item: Item) => item.minimum !== undefined && item.amount <= item.minimum!);
    renderItems();
  } catch {
    showAlert("Failed to load items", "error");
  }
}

function renderItems(): void {
  const $container = $("#lowStockGrid");
  if (!$container.length) return;

  if (lowStockItems.length === 0) {
    $container.empty().append(cloneTemplate("tpl-empty-all-stocked"));
    return;
  }

  $container.empty();
  for (const item of lowStockItems) {
    const isOutOfStock = item.amount === 0;
    const percentage = item.minimum ? Math.round((item.amount / item.minimum) * 100) : 0;
    const neededAmount = item.minimum ? item.minimum - item.amount : 1;

    const $card = cloneTemplate("tpl-lowstock-card");

    $card.find("[data-field='name']").text(item.name);
    $card.find("[data-field='location']").text(item.location);
    $card.find("[data-field='stock-level']").text(`${item.amount} / ${item.minimum}`);
    $card.find("[data-field='btn-text']").text(`Add ${neededAmount} to Cart`);

    const $progressBar = $card.find("[data-field='progress-bar']");
    $progressBar.css("width", `${Math.min(percentage, 100)}%`);
    $progressBar.addClass(isOutOfStock ? "bg-red-500" : "bg-yellow-500");

    $card.find("[data-field='badge']").append(cloneTemplate(isOutOfStock ? "tpl-badge-out" : "tpl-badge-low"));

    if (isOutOfStock) {
      $card.addClass("border-2 border-red-500");
    }

    $card.find("[data-action='add-shopping']").attr("data-id", String(item.id)).attr("data-amount", String(neededAmount));

    $container.append($card);
  }
}

async function addToShoppingList(itemId: number, amount: number): Promise<void> {
  try {
    await api.createShoppingItem({amount:Math.max(1, amount),itemId:itemId});
    const item = lowStockItems.find((i) => i.id === itemId);
    showAlert(`Added ${item?.name || "item"} to shopping list`, "success");
  } catch {
    showAlert("Failed to add to shopping list", "error");
  }
}

async function addAllToShoppingList(): Promise<void> {
  try {
    for (const item of lowStockItems) {
      const neededAmount = item.minimum ? item.minimum - item.amount : 1;
      await api.createShoppingItem({amount:Math.max(1, neededAmount), itemId: item.id!});
    }
    showAlert("All low stock items added to shopping list!", "success");
  } catch {
    showAlert("Failed to add items", "error");
  }
}

$(() => {
  loadLowStockItems();

  $("#addAllToShoppingBtn").on("click", addAllToShoppingList);

  $("#lowStockGrid").on("click", "button[data-action]", function () {
    const action = $(this).data("action");
    if (action === "add-shopping") {
      const id = parseInt($(this).data("id") as string, 10);
      const amount = parseInt($(this).data("amount") as string, 10);
      addToShoppingList(id, amount);
    }
  });
});
