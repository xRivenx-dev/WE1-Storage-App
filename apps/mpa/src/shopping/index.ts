import $ from "jquery";
import { api, type Item, type ShoppingItemWithDetails } from "../api";
import { cloneTemplate, escapeHtml, showAlert } from "../lib/utils";

let items: Item[] = [];
let shoppingList: ShoppingItemWithDetails[] = [];
const selectedForBought: Set<number> = new Set();
const selectedLocations: Set<string> = new Set();
let allLocations: string[] = [];

async function loadData(): Promise<void> {
  try {
    const [itemsResponse, shoppingResponse] = await Promise.all([api.getItems(), api.getShoppingList()]);

    items = itemsResponse.items;
    shoppingList = shoppingResponse.shoppingList;
    allLocations = [...new Set(items.map((item) => item.location))].sort();

    updateLocationOptions();
    renderShoppingList();
    updateItemSelect();
  } catch {
    showAlert("Failed to load data", "error");
  }
}

function getFilteredShoppingList(): ShoppingItemWithDetails[] {
  const search = (($("#searchInput").val() as string) || "").toLowerCase();
  const stockMin = $("#stockMin").val() ? parseInt($("#stockMin").val() as string, 10) : null;
  const stockMax = $("#stockMax").val() ? parseInt($("#stockMax").val() as string, 10) : null;

  return shoppingList.filter((shoppingItem) => {
    const item = items.find((i) => i.id === shoppingItem.itemId);
    if (!item) return false;

    if (search && !item.name.toLowerCase().includes(search)) {
      return false;
    }

    if (selectedLocations.size > 0 && !selectedLocations.has(item.location)) {
      return false;
    }

    if (stockMin !== null && item.amount < stockMin) {
      return false;
    }

    if (stockMax !== null && item.amount > stockMax) {
      return false;
    }

    return true;
  });
}

function renderShoppingList(): void {
  const $container = $("#shoppingList");
  if (!$container.length) return;

  const filteredList = getFilteredShoppingList();

  if (filteredList.length === 0) {
    const $empty = cloneTemplate("tpl-empty-state");
    const isEmpty = shoppingList.length === 0;
    $empty.find("[data-field='title']").text(isEmpty ? "Your shopping list is empty" : "No items match your filters");
    $empty.find("[data-field='subtitle']").text(isEmpty ? "Add items from your inventory or create new ones" : "Try adjusting your search or filters");
    $container.empty().append($empty);
    return;
  }

  $container.empty();
  for (const shoppingItem of filteredList) {
    const item = items.find((i) => i.id === shoppingItem.itemId);
    const isSelected = selectedForBought.has(shoppingItem.id);

    const $el = cloneTemplate("tpl-shopping-item");

    $el.find("[data-id]").attr("data-id", String(shoppingItem.id));
    $el.find("[data-field='amount']").text(String(shoppingItem.amount));
    $el.find("[data-field='name']").text(item ? item.name : "Unknown Item");
    $el.find("[data-field='stock']").text(`Stock: ${item ? item.amount : 0}`);

    if (item?.location) {
      $el.find("[data-field='location']").text(item.location);
    } else {
      $el.find("[data-field='location']").remove();
      $el.find("[data-field='separator']").remove();
    }

    if (isSelected) {
      $el.addClass("bg-green-50 dark:bg-green-900/20");
      $el.find("input[type='checkbox']").prop("checked", true);
    }

    $container.append($el);
  }
}

function updateLocationOptions(): void {
  const $container = $("#locationOptions");
  if (!$container.length) return;

  const searchTerm = (($("#locationSearch").val() as string) || "").toLowerCase();
  const filteredLocations = allLocations.filter((loc) => loc.toLowerCase().includes(searchTerm));

  if (filteredLocations.length === 0) {
    $container.html('<p class="text-sm text-gray-500 dark:text-gray-400 px-2 py-1">No locations found</p>');
    return;
  }

  $container.empty();
  for (const location of filteredLocations) {
    const $el = cloneTemplate("tpl-location-checkbox");
    $el.find("input").val(location).prop("checked", selectedLocations.has(location));
    $el.find("[data-field='name']").text(location);
    $container.append($el);
  }
}

function updateLocationFilterLabel(): void {
  const $label = $("#locationFilterLabel");
  if (!$label.length) return;

  if (selectedLocations.size === 0) {
    $label.text("All Locations");
  } else if (selectedLocations.size === 1) {
    $label.text([...selectedLocations][0]);
  } else {
    $label.text(`${selectedLocations.size} locations`);
  }
}

function updateConfirmButton(): void {
  const $btn = $("#confirmBoughtBtn");
  const $countSpan = $("#selectedCount");
  if (!$btn.length || !$countSpan.length) return;

  $countSpan.text(String(selectedForBought.size));

  if (selectedForBought.size > 0) {
    $btn.removeClass("hidden");
  } else {
    $btn.addClass("hidden");
  }
}

function updateItemSelect(): void {
  const $select = $("#shoppingItem");
  if (!$select.length) return;

  $select.html(
    '<option value="">Select an item...</option>' +
      items.map((item) => `<option value="${item.id}">${escapeHtml(item.name)} (${escapeHtml(item.location)})</option>`).join(""),
  );
}

function showModal(): void {
  const $modal = $("#shoppingModal");
  const $form = $("#shoppingForm");

  if (!$modal.length || !$form.length) return;

  ($form[0] as HTMLFormElement).reset();
  $("#shoppingId").val("");
  $modal.removeClass("hidden");
}

function hideModal(): void {
  $("#shoppingModal").addClass("hidden");
}

async function handleSubmit(e: Event): Promise<void> {
  e.preventDefault();

  const itemId = parseInt($("#shoppingItem").val() as string, 10);
  const amount = parseInt($("#shoppingAmount").val() as string, 10);

  try {
    await api.createShoppingItem({amount, itemId});
    showAlert("Added to shopping list", "success");
    hideModal();
    await loadData();
  } catch (_error) {
    showAlert("Failed to add item", "error");
  }
}

async function handleDelete(id: number): Promise<void> {
  try {
    await api.deleteShoppingItem(id);
    selectedForBought.delete(id);
    updateConfirmButton();
    showAlert("Removed from shopping list", "success");
    await loadData();
  } catch (_error) {
    showAlert("Failed to remove item", "error");
  }
}

async function updateShoppingAmount(id: number, delta: number): Promise<void> {
  const shoppingItem = shoppingList.find((s) => s.id === id);
  if (!shoppingItem) return;

  const newAmount = Math.max(1, shoppingItem.amount + delta);
  try {
    await api.updateShoppingItem(id, {amount:newAmount, itemId:shoppingItem.itemId});
    await loadData();
  } catch (_error) {
    showAlert("Failed to update amount", "error");
  }
}

async function handleConfirmBought(): Promise<void> {
  if (selectedForBought.size === 0) return;

  try {
    for (const shoppingId of selectedForBought) {
      const shoppingItem = shoppingList.find((s) => s.id === shoppingId);
      if (!shoppingItem) continue;

      const item = items.find((i) => i.id === shoppingItem.itemId);
      if (item) {
        await api.updateItem(shoppingItem.itemId, {
          ...item,
          amount: item.amount + shoppingItem.amount,
        });
      }
      await api.deleteShoppingItem(shoppingId);
    }

    const count = selectedForBought.size;
    selectedForBought.clear();
    updateConfirmButton();
    showAlert(`${count} item${count > 1 ? "s" : ""} added to storage!`, "success");
    await loadData();
  } catch (_error) {
    showAlert("Failed to update", "error");
  }
}

function toggleLocationDropdown(): void {
  $("#locationDropdown").toggleClass("hidden");
}

function closeLocationDropdown(): void {
  $("#locationDropdown").addClass("hidden");
}

$(() => {
  loadData();

  $("#addItemBtn").on("click", showModal);
  $("#cancelBtn").on("click", hideModal);
  $("#shoppingForm").on("submit", handleSubmit);
  $("#confirmBoughtBtn").on("click", handleConfirmBought);

  $("#searchInput").on("input", renderShoppingList);
  $("#stockMin").on("input", renderShoppingList);
  $("#stockMax").on("input", renderShoppingList);
  $("#clearStockFilter").on("click", () => {
    $("#stockMin").val("");
    $("#stockMax").val("");
    renderShoppingList();
  });

  $("#locationFilterBtn").on("click", toggleLocationDropdown);
  $("#locationSearch").on("input", updateLocationOptions);

  $("#clearLocations").on("click", () => {
    selectedLocations.clear();
    updateLocationOptions();
    updateLocationFilterLabel();
    renderShoppingList();
    closeLocationDropdown();
  });

  $("#applyLocations").on("click", () => {
    selectedLocations.clear();
    $(".location-checkbox:checked").each(function () {
      selectedLocations.add($(this).val() as string);
    });
    updateLocationFilterLabel();
    renderShoppingList();
    closeLocationDropdown();
  });

  $(document).on("click", (e) => {
    const $dropdown = $("#locationDropdown");
    const $btn = $("#locationFilterBtn");
    const target = e.target as unknown as Element;

    if (!$dropdown.is(target) && !$dropdown.has(target).length && !$btn.is(target) && !$btn.has(target).length) {
      closeLocationDropdown();
    }
  });

  $("#shoppingList").on("click", "input[data-action='toggle-bought']", function () {
    const id = parseInt($(this).data("id") as string, 10);
    if ($(this).is(":checked")) {
      selectedForBought.add(id);
    } else {
      selectedForBought.delete(id);
    }
    updateConfirmButton();
    renderShoppingList();
  });

  $("#shoppingList").on("click", "button[data-action]", function () {
    const action = $(this).data("action");
    const id = parseInt($(this).data("id") as string, 10);

    if (action === "delete") {
      handleDelete(id);
    } else if (action === "increase") {
      updateShoppingAmount(id, 1);
    } else if (action === "decrease") {
      updateShoppingAmount(id, -1);
    }
  });

  $("#locationOptions").on("change", ".location-checkbox", function () {
    const value = $(this).val() as string;
    if ($(this).is(":checked")) {
      selectedLocations.add(value);
    } else {
      selectedLocations.delete(value);
    }
  });
});
