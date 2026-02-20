import type { components } from "./schema";

export type PublicUser = components["schemas"]["PublicUser"];
export type Item = components["schemas"]["ItemWithLocation"];
export type Location = components["schemas"]["Location"];
export type UserSettings = components["schemas"]["UserSettings"];
export type AppSettings = components["schemas"]["AppSettings"];
export type AuditLogEntry = components["schemas"]["AuditLogEntry"];
export type AuditLog = AuditLogEntry; // Alias for backward compatibility
export type ShoppingListItem = components["schemas"]["ShoppingListItem"];
export type ShoppingListItemWithDetails = components["schemas"]["ShoppingListItemWithDetails"];
export type ShoppingItemWithDetails = ShoppingListItemWithDetails; // Alias for backward compatibility
export type DashboardStats = components["schemas"]["Stats"];

export type OAuthProvider = "github" | "google" | "authentik";

export type OAuthAccount = {
  provider: OAuthProvider;
  linkedAt: string;
};

export type InviteToken = {
  id: number;
  token: string;
  email: string | null;
  expiresAt: string;
  used: boolean;
  createdAt: string;
};

export type User = {
  id: number;
  email: string;
  name: string;
  role: "ADMIN" | "USER";
  lowStockNotify: boolean;
  emailNotify: boolean;
};

export type ItemFilters = {
  search?: string;
  searchIn?: string;
  location?: string;
  amount?: `${string},${string}`;
  minimum?: `${string},${string}`;
  stockStatus?: "low" | "out" | "ok";
  sortBy?: "name" | "amount" | "location" | "subtype" | "weight" | "minimum";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
};

export type ShoppingListFilters = {
  search?: string;
  sortBy?: "itemName" | "amount" | "itemAmount";
  sortOrder?: "asc" | "desc";
};

export type Pagination = {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
};

export type Facets = {
  locations: { value: string; count: number }[];
  stockStatus: { value: "low" | "out" | "ok"; count: number }[];
  totalCount: number;
};

export type ItemsResponse = {
  items: Item[];
  pagination: Pagination;
  facets: Facets;
};
