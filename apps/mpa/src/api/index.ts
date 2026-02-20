export { client } from "./client";
export { AuthService } from "./services/auth";
export { ItemsService } from "./services/items";
export { LocationsService } from "./services/locations";
export { SettingsService } from "./services/settings";
export { ShoppingService } from "./services/shopping";
export { UsersService } from "./services/users";

export type {
  AppSettings,
  AuditLog,
  AuditLogEntry,
  DashboardStats,
  Facets,
  InviteToken,
  Item,
  ItemFilters,
  ItemsResponse,
  Location,
  OAuthAccount,
  OAuthProvider,
  Pagination,
  PublicUser,
  ShoppingItemWithDetails,
  ShoppingListFilters,
  ShoppingListItem,
  ShoppingListItemWithDetails,
  User,
  UserSettings,
} from "./types";

import { AuthService } from "./services/auth";
import { ItemsService } from "./services/items";
import { LocationsService } from "./services/locations";
import { SettingsService } from "./services/settings";
import { ShoppingService } from "./services/shopping";
import { UsersService } from "./services/users";

export const api = {
  auth: AuthService,
  items: ItemsService,
  shopping: ShoppingService,
  locations: LocationsService,
  users: UsersService,
  settings: SettingsService,

  login: AuthService.login.bind(AuthService),
  logout: AuthService.logout.bind(AuthService),
  getProfile: AuthService.getProfile.bind(AuthService),
  getItems: ItemsService.getItems.bind(ItemsService),
  getItem: ItemsService.getItem.bind(ItemsService),
  createItem: ItemsService.createItem.bind(ItemsService),
  updateItem: ItemsService.updateItem.bind(ItemsService),
  deleteItem: ItemsService.deleteItem.bind(ItemsService),
  getShoppingList: ShoppingService.getShoppingList.bind(ShoppingService),
  createShoppingItem: ShoppingService.createShoppingItem.bind(ShoppingService),
  updateShoppingItem: ShoppingService.updateShoppingItem.bind(ShoppingService),
  deleteShoppingItem: ShoppingService.deleteShoppingItem.bind(ShoppingService),
  getAuditLogs: SettingsService.getAuditLogs.bind(SettingsService),
  getUsers: UsersService.getUsers.bind(UsersService),
  createUser: UsersService.createUser.bind(UsersService),
  deleteUser: UsersService.deleteUser.bind(UsersService),
  resetUserPassword: UsersService.resetUserPassword.bind(UsersService),
  getUserSettings: UsersService.getUserSettings.bind(UsersService),
  updateUserSettings: UsersService.updateUserSettings.bind(UsersService),
  getSettings: SettingsService.getSettings.bind(SettingsService),
  updateSettings: SettingsService.updateSettings.bind(SettingsService),
  getStats: SettingsService.getStats.bind(SettingsService),
  getOAuthProviders: SettingsService.getOAuthProviders.bind(SettingsService),
  getMyOAuthAccounts: AuthService.getOAuthAccounts.bind(AuthService),
  unlinkOAuthAccount: AuthService.unlinkOAuthAccount.bind(AuthService),
  getOAuthLoginUrl: AuthService.getOAuthLoginUrl.bind(AuthService),
  handleOAuthCallback: AuthService.handleOAuthCallback.bind(AuthService),
  getLocations: LocationsService.getLocations.bind(LocationsService),
  getLocation: LocationsService.getLocation.bind(LocationsService),
  createLocation: LocationsService.createLocation.bind(LocationsService),
  updateLocation: LocationsService.updateLocation.bind(LocationsService),
  deleteLocation: LocationsService.deleteLocation.bind(LocationsService),
  isLoggedIn: AuthService.isLoggedIn.bind(AuthService),
  getAccessToken: AuthService.getAccessToken.bind(AuthService),
};
