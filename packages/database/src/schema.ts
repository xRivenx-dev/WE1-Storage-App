import { relations } from "drizzle-orm";
import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").unique().notNull(),
  name: text("name").notNull(),
  password: text("password").notNull(),
  role: text("role", { enum: ["ADMIN", "USER"] })
    .notNull()
    .default("USER"),
  lowStockNotify: boolean("low_stock_notify").notNull().default(true),
  emailNotify: boolean("email_notify").notNull().default(true),
});

export const refreshTokens = pgTable("refresh_tokens", {
  id: serial("id").primaryKey(),
  token: text("token").notNull(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  userAgent: text("user_agent"),
});

export const OAuthProviders = ["github", "google", "authentik"] as const;
export type OAuthProvider = (typeof OAuthProviders)[number];

export const oauthAccounts = pgTable("oauth_accounts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider", { enum: OAuthProviders }).notNull(),
  providerId: text("provider_id").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userRelations = relations(users, ({ many }) => ({
  refreshTokens: many(refreshTokens),
  oauthAccounts: many(oauthAccounts),
}));

export const refreshTokensRelations = relations(refreshTokens, ({ one }) => ({
  user: one(users, {
    fields: [refreshTokens.userId],
    references: [users.id],
  }),
}));

export const oauthAccountsRelations = relations(oauthAccounts, ({ one }) => ({
  user: one(users, {
    fields: [oauthAccounts.userId],
    references: [users.id],
  }),
}));

export const locations = pgTable("locations", {
  id: serial("id").primaryKey(),
  name: text("name").unique().notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const stockStatus = ["low", "out", "ok"] as const;

export const items = pgTable("items", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  weight: text("weight").notNull(),
  subtype: text("subtype"),
  amount: integer("amount").notNull().default(0),
  locationId: integer("location_id")
    .notNull()
    .references(() => locations.id, { onDelete: "cascade" }),
  minimum: integer("minimum").default(0),
});

export const shoppingItems = pgTable("shopping_items", {
  id: serial("id").primaryKey(),
  amount: integer("amount").notNull().default(1),
  itemId: integer("item_id")
    .notNull()
    .references(() => items.id, { onDelete: "cascade" }),
});

export const shoppingItemsRelations = relations(shoppingItems, ({ one }) => ({
  item: one(items, {
    fields: [shoppingItems.itemId],
    references: [items.id],
  }),
}));

export const itemsRelations = relations(items, ({ one }) => ({
  location: one(locations, {
    fields: [items.locationId],
    references: [locations.id],
  }),
}));

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action", { enum: ["CREATE", "UPDATE", "DELETE"] }).notNull(),
  tableName: text("table_name").notNull(),
  recordId: integer("record_id"),
  oldValue: text("old_value"),
  newValue: text("new_value"),
});

export const appSettings = pgTable("app_settings", {
  id: serial("id").primaryKey(),
  signupEnabled: boolean("signup_enabled").notNull().default(true),
});

export const inviteTokens = pgTable("invite_tokens", {
  id: serial("id").primaryKey(),
  token: text("token").unique().notNull(),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  email: text("email"),
  expiresAt: timestamp("expires_at").notNull(),
  used: boolean("used").notNull().default(false),
  usedBy: integer("used_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
