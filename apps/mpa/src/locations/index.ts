import $ from "jquery";
import { api, type Location } from "../api";
import { cloneTemplate, escapeHtml, showAlert } from "../lib/utils.ts";

let editingLocationId: number | null = null;

async function loadLocations(): Promise<void> {
  try {
    const response = await api.getLocations();
    const $container = $("#locationsContainer");

    if (response.locations.length === 0) {
      $container.empty().append(cloneTemplate("tpl-no-locations"));
      return;
    }

    let html = "";
    $container.empty();
    for (const location of response.locations) {
      const $location = cloneTemplate("tpl-location-entry");
      $location.find("[data-field='location-name']").text(escapeHtml(location.name));
      if (location.description) {
        $location.find("[data-field='location-description']").text(escapeHtml(location.description));
      }
      $location.find("button[data-edit]").data("edit", location.id);
      $location.find("button[data-delete]").data("delete", location.id);
      $container.append($location);
    }

    $("[data-edit]").on("click", async function () {
      const locationId = parseInt($(this).data("edit"), 10);
      await editLocation(locationId);
    });

    $("[data-delete]").on("click", async function () {
      const locationId = parseInt($(this).data("delete"), 10);
      await deleteLocation(locationId);
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load locations";
    showAlert(message, "error");
    $("#locationsContainer").html(`<p class="text-center text-red-500 py-8">${escapeHtml(message)}</p>`);
  }
}

function openModal(title: string, location?: Location): void {
  $("#locationModalTitle").text(title);
  $("#locationName").val(location?.name || "");
  $("#locationDescription").val(location?.description || "");
  editingLocationId = location?.id || null;
  $("#locationModal").removeClass("hidden");
}

function closeModal(): void {
  $("#locationModal").addClass("hidden");
  $<HTMLFormElement>("#locationForm")[0].reset();
  editingLocationId = null;
}

async function saveLocation(name: string, description: string): Promise<void> {
  try {
    if (editingLocationId) {
      await api.updateLocation(editingLocationId, { name, description: description || null });
      showAlert("Location updated successfully", "success");
    } else {
      await api.createLocation({ name, description: description || null });
      showAlert("Location created successfully", "success");
    }
    closeModal();
    await loadLocations();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save location";
    showAlert(message, "error");
  }
}

async function editLocation(id: number): Promise<void> {
  try {
    const location = await api.getLocation(id);
    openModal("Edit Location", location);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load location";
    showAlert(message, "error");
  }
}

async function deleteLocation(id: number): Promise<void> {
  const confirmed = confirm("Are you sure you want to delete this location? This action cannot be undone.");
  if (!confirmed) return;

  try {
    await api.deleteLocation(id);
    showAlert("Location deleted successfully", "success");
    await loadLocations();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete location";
    showAlert(message, "error");
  }
}

$(() => {
  loadLocations();

  $("#addLocationBtn").on("click", () => {
    openModal("Add Location");
  });

  $("#closeModal").on("click", closeModal);

  $("#locationModal").on("click", (e) => {
    if (e.target === e.currentTarget) {
      closeModal();
    }
  });

  $("#locationForm").on("submit", (e) => {
    e.preventDefault();
    const name = $("#locationName").val() as string;
    const description = $("#locationDescription").val() as string;
    saveLocation(name.trim(), description.trim());
  });
});
