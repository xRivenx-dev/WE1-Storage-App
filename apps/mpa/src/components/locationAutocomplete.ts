import $ from "jquery";
import { api, type Location } from "../api";

export class LocationAutocomplete {
  private $container: JQuery<HTMLElement>;
  private $input: JQuery<HTMLInputElement>;
  private $dropdown: JQuery<HTMLElement>;
  private locations: Location[] = [];
  private selectedLocation: Location | null = null;
  private onChange: (location: Location | null) => void;

  constructor(containerId: string, onChange: (location: Location | null) => void) {
    this.$container = $(`#${containerId}`);
    this.onChange = onChange;

    this.$container.html(`
      <div class="relative">
        <input
          type="text"
          id="${containerId}-input"
          placeholder="Type to search locations..."
          class="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          autocomplete="off"
        />
        <div id="${containerId}-dropdown" class="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-60 overflow-y-auto hidden">
        </div>
      </div>
    `);

    this.$input = this.$container.find(`#${containerId}-input`) as JQuery<HTMLInputElement>;
    this.$dropdown = this.$container.find(`#${containerId}-dropdown`);

    this.initEventListeners();
    this.loadLocations();
  }

  private async loadLocations(): Promise<void> {
    try {
      const response = await api.getLocations();
      this.locations = response.locations;
    } catch (err) {
      console.error("Failed to load locations:", err);
      this.locations = [];
    }
  }

  private initEventListeners(): void {
    this.$input.on("input", () => this.handleInput());
    this.$input.on("focus", () => this.handleInput());

    $(document).on("click", (e) => {
      if (!this.$container[0].contains(e.target as Node)) {
        this.hideDropdown();
      }
    });
  }

  private handleInput(): void {
    const query = this.$input.val() as string;
    const filtered = this.filterLocations(query);

    if (filtered.length === 0) {
      this.hideDropdown();
      return;
    }

    this.showDropdown(filtered);
  }

  private filterLocations(query: string): Location[] {
    if (!query) return this.locations;

    const lowerQuery = query.toLowerCase();
    return this.locations.filter((loc) => loc.name.toLowerCase().includes(lowerQuery) || (loc.description?.toLowerCase().includes(lowerQuery) ?? false));
  }

  private showDropdown(locations: Location[]): void {
    let html = "";

    for (const location of locations) {
      html += `
        <div class="location-option px-4 py-3 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer border-b border-gray-100 dark:border-gray-700 last:border-0" data-location-id="${location.id}">
          <div class="font-medium text-gray-900 dark:text-white">${this.escapeHtml(location.name)}</div>
          ${location.description ? `<div class="text-sm text-gray-500 dark:text-gray-400">${this.escapeHtml(location.description)}</div>` : ""}
        </div>
      `;
    }

    this.$dropdown.html(html);
    this.$dropdown.removeClass("hidden");

    this.$dropdown.find(".location-option").on("click", (e) => {
      const locationId = parseInt($(e.currentTarget).data("location-id"), 10);
      this.selectLocation(locationId);
    });
  }

  private hideDropdown(): void {
    this.$dropdown.addClass("hidden");
  }

  private selectLocation(id: number): void {
    const location = this.locations.find((loc) => loc.id === id);
    if (!location) return;

    this.selectedLocation = location;
    this.$input.val(location.name);
    this.hideDropdown();
    this.onChange(location);
  }

  public setLocation(locationId: number | null): void {
    if (locationId === null) {
      this.clear();
      return;
    }

    const location = this.locations.find((loc) => loc.id === locationId);
    if (location) {
      this.selectedLocation = location;
      this.$input.val(location.name);
    }
  }

  public getSelectedLocationName(): string | null {
    return this.selectLocation?.name ?? null;
  }

  public getSelectedLocationId(): number | null {
    return this.selectedLocation?.id ?? null;
  }

  public clear(): void {
    this.selectedLocation = null;
    this.$input.val("");
    this.hideDropdown();
    this.onChange(null);
  }

  private escapeHtml(text: string): string {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }
}

export default LocationAutocomplete;
