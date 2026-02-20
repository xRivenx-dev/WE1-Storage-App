import $ from "jquery";
import { api, type Item, type Facets, type ItemFilters, type Pagination } from "../api";
import { LocationAutocomplete } from "../components/locationAutocomplete";
import { cloneTemplate, showAlert } from "../lib/utils";

type SortColumn = NonNullable<ItemFilters["sortBy"]> | "status";

const selectedLocations: Set<string> = new Set();
let deleteItemId: number | null = null;
let currentFilters: ItemFilters = { limit: 20, page: 1 };
let currentFacets: Facets | null = null;
let currentPagination: Pagination | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
const amountRangeMax = 100;
let locationAutocomplete: LocationAutocomplete;

// Column visibility state
const columnVisibility: Record<string, boolean> = {
  subtype: true,
  location: true,
  amount: true,
  status: true,
};

function getItemStatus(item: Item): "out" | "low" | "ok" {
  if (item.amount === 0) return "out";
  if (item.minimum !== undefined && item.minimum !== null && item.amount <= item.minimum) return "low";
  return "ok";
}

function debounce(fn: () => void, delay: number): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(fn, delay);
}

// Load column visibility from localStorage
function loadColumnVisibility(): void {
  const saved = localStorage.getItem("itemsColumnVisibility");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      Object.assign(columnVisibility, parsed);
    } catch {
      // ignore invalid JSON
    }
  }
}

// Save column visibility to localStorage
function saveColumnVisibility(): void {
  localStorage.setItem("itemsColumnVisibility", JSON.stringify(columnVisibility));
}

// Apply column visibility to table
function applyColumnVisibility(): void {
  for (const [column, visible] of Object.entries(columnVisibility)) {
    const display = visible ? "" : "none";
    $(`tr [data-column="${column}"]`).css("display", display);
    $(`.column-toggle[data-column="${column}"]`).prop("checked", visible);
  }
}

async function loadItems(): Promise<void> {
  try {
    const response = await api.getItems(currentFilters);
    currentFacets = response.facets;
    currentPagination = response.pagination;

    renderItems(response.items);
    renderFacets();
    renderPagination();
    updateFilterBadges();
    applyColumnVisibility();
  } catch {
    showAlert("Failed to load items", "error");
  }
}

function buildFiltersFromUI(): ItemFilters {
  const filters: ItemFilters = {
    limit: currentFilters.limit ?? 20,
    page: 1,
  };

  const search = $("#searchInput").val() as string;
  if (search) filters.search = search;

  if (selectedLocations.size > 0) {
    filters.location = [...selectedLocations].join(",");
  }

  const parseAmount = (amount: string, defaultValue: string | number = 0) => (amount.trim().length === 0 ? defaultValue : parseInt(amount, 10));

  const amountMin = $("#amountMin").val() as string;
  const amountMax = $("#amountMax").val() as string;
  if (amountMin !== "" || amountMax !== "") filters.amount = `${parseAmount(amountMin, "")},${parseAmount(amountMax, "")}`;

  const stockStatus = $('input[name="stockStatus"]:checked').val() as string;
  if (stockStatus) filters.stockStatus = stockStatus as ItemFilters["stockStatus"];

  if (currentFilters.sortBy) filters.sortBy = currentFilters.sortBy;
  if (currentFilters.sortOrder) filters.sortOrder = currentFilters.sortOrder;

  console.log(filters);

  return filters;
}

function applyFilters(): void {
  currentFilters = buildFiltersFromUI();
  loadItems();
}

function goToPage(page: number): void {
  currentFilters.page = page;
  loadItems();
}

function updateSortIndicators(): void {
  $("th[data-sort] .sort-icon").text("");
  if (currentFilters.sortBy) {
    const icon = currentFilters.sortOrder === "asc" ? "↑" : "↓";
    $(`th[data-sort="${currentFilters.sortBy}"] .sort-icon`).text(icon);
  }
}

function handleSort(column: SortColumn): void {
  if (column === "status") return;

  if (currentFilters.sortBy === column) {
    currentFilters.sortOrder = currentFilters.sortOrder === "asc" ? "desc" : "asc";
  } else {
    currentFilters.sortBy = column;
    currentFilters.sortOrder = "asc";
  }

  currentFilters.page = 1;
  updateSortIndicators();
  loadItems();
}

function updateFilterBadges(): void {
  // Location badges
  const $locationBadges = $("#locationFilterBadges");
  const $locationBadgesList = $("#locationBadgesList");
  const $locationClearContainer = $("#locationClearContainer");

  if (selectedLocations.size > 0) {
    $locationBadges.removeClass("hidden");
    $locationClearContainer.removeClass("hidden");
    $locationBadgesList.empty();

    for (const loc of selectedLocations) {
      const $badge = cloneTemplate("tpl-selected-location");
      console.log(loc);
      $badge.find("[data-field='name']").text(loc);
      $badge.find("button").attr("data-remove-location", loc);

      // const $badge = $(`
      //   <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-200">
      //     ${loc}
      //     <button type="button" data-remove-location="${loc}" class="hover:text-primary-600 dark:hover:text-primary-300">
      //       <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      //         <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
      //       </svg>
      //     </button>
      //   </span>
      // `);
      $locationBadgesList.append($badge);
    }
  } else {
    $locationBadges.addClass("hidden");
    $locationClearContainer.addClass("hidden");
  }

  // Amount badge
  const $amountBadge = $("#amountFilterBadge");
  const $amountBadgeText = $("#amountBadgeText");
  const $amountClearContainer = $("#amountClearContainer");
  const amountMin = $("#amountMin").val() as string;
  const amountMax = $("#amountMax").val() as string;

  if (amountMin || amountMax) {
    const minText = amountMin || "0";
    const maxText = amountMax || "∞";
    $amountBadgeText.text(`${minText} - ${maxText}`);
    $amountBadge.removeClass("hidden");
    $amountClearContainer.removeClass("hidden");
  } else {
    $amountBadge.addClass("hidden");
    $amountClearContainer.addClass("hidden");
  }

  // Stock badge
  const $stockBadge = $("#stockFilterBadge");
  const $stockBadgeText = $("#stockBadgeText");
  const $stockClearContainer = $("#stockClearContainer");
  const stockStatus = $('input[name="stockStatus"]:checked').val() as string;

  if (stockStatus) {
    const labels: Record<string, string> = { low: "Low Stock", out: "Out of Stock", ok: "In Stock" };
    $stockBadgeText.text(labels[stockStatus] || stockStatus);
    $stockBadge.removeClass("hidden");
    $stockClearContainer.removeClass("hidden");

    // Highlight selected option
    $(".stock-option").removeClass("bg-gray-100 dark:bg-gray-700");
    $(`.stock-radio[value="${stockStatus}"]`).closest(".stock-option").addClass("bg-gray-100 dark:bg-gray-700");
  } else {
    $stockBadge.addClass("hidden");
    $stockClearContainer.addClass("hidden");
    $(".stock-option").removeClass("bg-gray-100 dark:bg-gray-700");
  }

  // Reset all button visibility
  const hasFilters = selectedLocations.size > 0 || amountMin || amountMax || stockStatus;
  $("#resetAllFilters").toggleClass("hidden", !hasFilters);
}

function updateAmountSlider(): void {
  const minVal = parseInt($("#amountMin").val() as string, 10) || 0;
  const maxVal = parseInt($("#amountMax").val() as string, 10) || amountRangeMax;

  const minPercent = Math.max(0, Math.min(100, (minVal / amountRangeMax) * 100));
  const maxPercent = Math.max(0, Math.min(100, (maxVal / amountRangeMax) * 100));

  $("#amountThumbMin").css("left", `${minPercent}%`);
  $("#amountThumbMax").css("left", `${maxPercent}%`);
  $("#amountRangeTrack").css({ left: `${minPercent}%`, right: `${100 - maxPercent}%` });
}

function renderFacets(): void {
  if (!currentFacets) return;

  const $locationOptions = $("#locationOptions");
  if ($locationOptions.length) {
    const searchTerm = (($("#locationSearch").val() as string) || "").toLowerCase();
    const filteredLocations = currentFacets.locations.filter((loc) => loc.value.toLowerCase().includes(searchTerm));

    if (filteredLocations.length === 0) {
      $locationOptions.html('<p class="text-sm text-gray-500 dark:text-gray-400 px-2 py-1">No locations found</p>');
    } else {
      $locationOptions.empty();
      for (const loc of filteredLocations) {
        const $el = cloneTemplate("tpl-location-checkbox");
        $el.find("input").val(loc.value).prop("checked", selectedLocations.has(loc.value));
        $el.find("[data-field='name']").text(loc.value);
        $el.find("[data-field='count']").text(String(loc.count));
        $locationOptions.append($el);
      }
    }
  }
}

function renderPagination(): void {
  const $container = $("#paginationContainer");
  if (!$container.length || !currentPagination) return;

  const { page, totalPages, totalItems, limit } = currentPagination;

  if (totalPages <= 1) {
    $container.html(`<span class="text-sm text-gray-500 dark:text-gray-400">${totalItems} item${totalItems !== 1 ? "s" : ""}</span>`);
    return;
  }

  const $el = cloneTemplate("tpl-pagination");
  const startItem = (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, totalItems);
  $el.find("[data-field='info']").text(`Showing ${startItem}-${endItem} of ${totalItems} items`);

  const $buttons = $el.find("[data-field='buttons']");

  const prevBtn = cloneTemplate("tpl-pagination-btn");
  prevBtn.attr("data-page", String(page - 1)).text("←");
  if (page === 1) prevBtn.prop("disabled", true).addClass("opacity-50 cursor-not-allowed");
  $buttons.append(prevBtn);

  const pages: (number | string)[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push("...");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push("...");
    pages.push(totalPages);
  }

  for (const p of pages) {
    if (p === "...") {
      $buttons.append(cloneTemplate("tpl-pagination-ellipsis"));
    } else {
      const tplId = p === page ? "tpl-pagination-btn-active" : "tpl-pagination-btn";
      const btn = cloneTemplate(tplId);
      btn.attr("data-page", String(p)).text(String(p));
      $buttons.append(btn);
    }
  }

  const nextBtn = cloneTemplate("tpl-pagination-btn");
  nextBtn.attr("data-page", String(page + 1)).text("→");
  if (page === totalPages) nextBtn.prop("disabled", true).addClass("opacity-50 cursor-not-allowed");
  $buttons.append(nextBtn);

  $container.empty().append($el);
}

function renderItems(items: Item[]): void {
  const $tbody = $("#itemsTableBody");
  if (!$tbody.length) return;

  if (items.length === 0) {
    $tbody.empty().append(cloneTemplate("tpl-empty-row"));
    return;
  }

  $tbody.empty();
  for (const item of items) {
    const status = getItemStatus(item);
    const $row = cloneTemplate("tpl-item-row");

    console.log(item);

    $row.find("[data-id]").attr("data-id", String(item.id));
    $row.find("[data-field='name']").text(item.name);
    $row.find("[data-field='subtype']").text(item.subtype || "-");
    $row.find("[data-field='location']").text(item.location);
    $row.find("[data-field='amount']").text(String(item.amount));

    if (item.weight) {
      $row.find("[data-field='weight']").text(item.weight);
    } else {
      $row.find("[data-field='weight']").remove();
    }

    if (item.minimum !== undefined && item.minimum !== null) {
      $row.find("[data-field='minimum']").text(`Min: ${item.minimum}`);
    } else {
      $row.find("[data-field='minimum']").remove();
    }

    const statusTplId = status === "out" ? "tpl-status-out-of-stock" : status === "low" ? "tpl-status-low-stock" : "tpl-status-in-stock";
    $row.find("[data-field='status']").append(cloneTemplate(statusTplId));

    if (status === "out") {
      $row.addClass("bg-red-50 dark:bg-red-900/10");
    }

    $tbody.append($row);
  }
}

function showModal(item?: Item): void {
  const $modal = $("#itemModal");
  const $title = $("#modalTitle");
  const $form = $("#itemForm");

  if (!$modal.length || !$title.length || !$form.length) return;

  if (item) {
    $title.text("Edit Item");
    $("#itemId").val(String(item.id));
    $("#itemName").val(item.name);
    $("#itemSubtype").val(item.subtype || "");
    $("#itemWeight").val(item.weight);
    if (locationAutocomplete && item.location && item.locationId) {
      locationAutocomplete.setLocation(item.locationId);
    }
    $("#itemAmount").val(String(item.amount));
    $("#itemMinimum").val(item.minimum !== undefined && item.minimum !== null ? String(item.minimum) : "");
  } else {
    $title.text("Add Item");
    $form.trigger("reset");
    $("#itemId").val("");
    if (locationAutocomplete) {
      locationAutocomplete.clear();
    }
  }

  $modal.removeClass("hidden");
}

function hideModal(): void {
  $("#itemModal").addClass("hidden");
}

function showDeleteModal(id: number): void {
  deleteItemId = id;
  $("#deleteModal").removeClass("hidden");
}

function hideDeleteModal(): void {
  deleteItemId = null;
  $("#deleteModal").addClass("hidden");
}

async function handleSubmit(e: Event): Promise<void> {
  e.preventDefault();

  const id = $("#itemId").val() as string;
  const minimumVal = $("#itemMinimum").val() as string;
  const locationId = locationAutocomplete.getSelectedLocationId();
  const locationName = locationAutocomplete.getSelectedLocationName();

  if (!locationId || !locationName) {
    showAlert("Please select a location", "error");
    return;
  }

  const item = {
    name: $("#itemName").val() as string,
    subtype: ($("#itemSubtype").val() as string) || null,
    weight: $("#itemWeight").val() as string,
    locationId,
    location: locationName,
    amount: parseInt($("#itemAmount").val() as string, 10),
    minimum: minimumVal ? parseInt(minimumVal, 10) : null,
  };

  try {
    if (id) {
      await api.updateItem(parseInt(id, 10), item);
      showAlert("Item updated successfully", "success");
    } else {
      await api.createItem(item);
      showAlert("Item created successfully", "success");
    }
    hideModal();
    await loadItems();
  } catch {
    showAlert("Failed to save item", "error");
  }
}

async function handleDelete(): Promise<void> {
  if (!deleteItemId) return;

  try {
    await api.deleteItem(deleteItemId);
    showAlert("Item deleted successfully", "success");
    hideDeleteModal();
    await loadItems();
  } catch {
    showAlert("Failed to delete item", "error");
  }
}

async function updateAmount(id: number, delta: number): Promise<void> {
  try {
    const item = await api.getItem(id);
    const newAmount = Math.max(0, item.amount + delta);
    await api.updateItem(id, { amount: newAmount });
    await loadItems();
  } catch {
    showAlert("Failed to update amount", "error");
  }
}

async function addToShoppingList(id: number): Promise<void> {
  try {
    const item = await api.getItem(id);
    const amount = item.minimum !== undefined && item.minimum !== null ? Math.max(1, item.minimum - item.amount) : 1;
    await api.createShoppingItem({ amount: amount, itemId: id });
    showAlert(`Added ${item.name} to shopping list`, "success");
  } catch {
    showAlert("Failed to add to shopping list", "error");
  }
}

function closeAllDropdowns(): void {
  $("#locationDropdown, #amountDropdown, #stockDropdown, #columnsDropdown").addClass("hidden");
}

function resetAllFilters(): void {
  selectedLocations.clear();
  $("#amountMin, #amountMax").val("");
  $('input[name="stockStatus"]').prop("checked", false);
  updateAmountSlider();
  updateFilterBadges();
  applyFilters();
}

$(() => {
  loadColumnVisibility();
  loadItems();

  locationAutocomplete = new LocationAutocomplete("itemLocationAutocomplete", () => {});

  $("#addItemBtn").on("click", () => showModal());
  $("#cancelBtn").on("click", hideModal);
  $("#itemForm").on("submit", handleSubmit);
  $("#cancelDeleteBtn").on("click", hideDeleteModal);
  $("#confirmDeleteBtn").on("click", handleDelete);

  // Search filter
  $("#searchInput").on("input", () => debounce(applyFilters, 300));

  // Column visibility toggle
  $("#columnsToggleBtn").on("click", (e) => {
    e.stopPropagation();
    closeAllDropdowns();
    $("#columnsDropdown").toggleClass("hidden");
  });

  $(".column-toggle").on("change", function () {
    const column = $(this).data("column") as string;
    columnVisibility[column] = $(this).is(":checked");
    saveColumnVisibility();
    applyColumnVisibility();
  });

  // Location filter
  $("#locationFilterBtn").on("click", (e) => {
    e.stopPropagation();
    closeAllDropdowns();
    $("#locationDropdown").toggleClass("hidden");
  });

  $("#locationSearch").on("input", renderFacets);

  $("#locationOptions").on("change", ".location-checkbox", function () {
    const value = $(this).val() as string;
    if ($(this).is(":checked")) {
      selectedLocations.add(value);
    } else {
      selectedLocations.delete(value);
    }
    updateFilterBadges();
    applyFilters();
  });

  $("#clearLocations").on("click", () => {
    selectedLocations.clear();
    renderFacets();
    updateFilterBadges();
    applyFilters();
  });

  // Remove individual location badge
  $(document.body).on("click", "[data-remove-location]", function (e) {
    e.stopPropagation();
    const loc = $(this).data("remove-location") as string;
    selectedLocations.delete(loc);
    renderFacets();
    updateFilterBadges();
    applyFilters();
  });

  // Amount filter
  $("#amountFilterBtn").on("click", (e) => {
    e.stopPropagation();
    closeAllDropdowns();
    $("#amountDropdown").toggleClass("hidden");
    updateAmountSlider();
  });

  $("#amountMin, #amountMax").on("input", () => {
    updateAmountSlider();
    debounce(() => {
      updateFilterBadges();
      applyFilters();
    }, 300);
  });

  $("#clearAmountFilter").on("click", () => {
    $("#amountMin, #amountMax").val("");
    updateAmountSlider();
    updateFilterBadges();
    applyFilters();
  });

  // Amount slider thumb drag
  let draggingThumb: "min" | "max" | null = null;

  function handleThumbDrag(e: JQuery.MouseMoveEvent | JQuery.TouchMoveEvent): void {
    if (!draggingThumb) return;

    const $track = $<HTMLDivElement>("#amountRangeTrack").parent();
    const rect = $track[0].getBoundingClientRect();
    const clientX = "touches" in e.originalEvent! ? (e.originalEvent as TouchEvent).touches[0].clientX : (e.originalEvent as MouseEvent).clientX;
    let percent = ((clientX - rect.left) / rect.width) * 100;
    percent = Math.max(0, Math.min(100, percent));
    const value = Math.round((percent / 100) * amountRangeMax);

    const $amounMaxInput = $<HTMLInputElement>("#amountMax");
    const $amountMinInput = $<HTMLInputElement>("#amountMin");
    if (draggingThumb === "min") {
      const maxVal = parseInt($amounMaxInput.val() ?? amountRangeMax.toString());
      if (value <= maxVal) {
        $amountMinInput.val(value);
      }
    } else {
      const minVal = parseInt($amountMinInput.val() ?? "0");
      if (value >= minVal) {
        $amounMaxInput.val(value);
      }
    }

    updateAmountSlider();
  }

  function stopThumbDrag(): void {
    if (draggingThumb) {
      draggingThumb = null;
      updateFilterBadges();
      applyFilters();
    }
    $(document).off("mousemove touchmove", handleThumbDrag);
    $(document).off("mouseup touchend", stopThumbDrag);
  }

  $("#amountThumbMin").on("mousedown touchstart", (e) => {
    e.preventDefault();
    draggingThumb = "min";
    $(document).on("mousemove touchmove", handleThumbDrag);
    $(document).on("mouseup touchend", stopThumbDrag);
  });

  $("#amountThumbMax").on("mousedown touchstart", (e) => {
    e.preventDefault();
    draggingThumb = "max";
    $(document).on("mousemove touchmove", handleThumbDrag);
    $(document).on("mouseup touchend", stopThumbDrag);
  });

  // Stock filter
  $("#stockFilterBtn").on("click", (e) => {
    e.stopPropagation();
    closeAllDropdowns();
    $("#stockDropdown").toggleClass("hidden");
  });

  $(".stock-radio").on("change", () => {
    updateFilterBadges();
    applyFilters();
  });

  $("#clearStockFilter").on("click", () => {
    $('input[name="stockStatus"]').prop("checked", false);
    updateFilterBadges();
    applyFilters();
  });

  // Reset all filters
  $("#resetAllFilters").on("click", resetAllFilters);

  // Close dropdowns on click outside
  $(document.body).on("click", (e) => {
    const target = e.target as Element;
    const $dropdowns = $("#locationDropdown, #amountDropdown, #stockDropdown, #columnsDropdown");
    const $buttons = $("#locationFilterBtn, #amountFilterBtn, #stockFilterBtn, #columnsToggleBtn");

    let isInsideDropdown = false;
    $dropdowns.each(function () {
      if ($(this).is(target) || $(this).has(target).length) {
        isInsideDropdown = true;
      }
    });

    let isButton = false;
    $buttons.each(function () {
      if ($(this).is(target) || $(this).has(target).length) {
        isButton = true;
      }
    });

    if (!isInsideDropdown && !isButton) {
      closeAllDropdowns();
    }
  });

  // Sorting
  $("th[data-sort]").on("click", function () {
    const column = $(this).data("sort") as SortColumn;
    handleSort(column);
  });

  // Pagination
  $("#paginationContainer").on("click", "button[data-page]", function () {
    const page = parseInt($(this).data("page") as string, 10);
    if (!Number.isNaN(page) && page >= 1 && currentPagination && page <= currentPagination.totalPages) {
      goToPage(page);
    }
  });

  // Table row actions
  $("#itemsTableBody").on("click", "button[data-action]", async function () {
    const action = $(this).data("action");
    const id = parseInt($(this).data("id") as string, 10);

    if (action === "edit") {
      try {
        const item = await api.getItem(id);
        showModal(item);
      } catch {
        showAlert("Failed to load item", "error");
      }
    } else if (action === "delete") {
      showDeleteModal(id);
    } else if (action === "increase") {
      updateAmount(id, 1);
    } else if (action === "decrease") {
      updateAmount(id, -1);
    } else if (action === "add-shopping") {
      addToShoppingList(id);
    }
  });
});
