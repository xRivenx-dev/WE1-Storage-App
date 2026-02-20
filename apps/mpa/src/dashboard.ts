import $ from "jquery";
import { api } from "./api";
import { cloneTemplate } from "./lib/utils.ts";

async function loadDashboard(): Promise<void> {
  try {
    const [stats, itemsResponse] = await Promise.all([api.getStats(), api.getItems({ stockStatus: "low", limit: 5 })]);

    const lowStockItems = itemsResponse.items;

    $("#totalItems").text(String(stats.totalItems));
    $("#lowStockCount").text(String(stats.lowStockCount));
    $("#shoppingCount").text(String(stats.shoppingListCount));
    $("#outOfStockCount").text(String(stats.outOfStockCount));

    const $lowStockList = $("#lowStockList");
    if ($lowStockList.length) {
      if (lowStockItems.length === 0) {
        $lowStockList.empty().append(cloneTemplate("tpl-all-stocked"));
      } else {
        $lowStockList.empty();
        for (const item of lowStockItems) {
          const $el = cloneTemplate("tpl-lowstock-item");
          $el.find("[data-field='name']").text(item.name);
          $el.find("[data-field='location']").text(item.location);
          $el.find("[data-field='stock']").text(`${item.amount} / ${item.minimum}`);
          $lowStockList.append($el);
        }
      }
    }
  } catch (error) {
    console.error("Failed to load dashboard:", error);
  }
}

$(() => loadDashboard());
