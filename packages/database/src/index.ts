import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { type BunSQLDatabase, drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import * as Schemas from "./schema";

export * from "./errors";
export * from "./schema";

export const Schema = Schemas;

export type Database = BunSQLDatabase<typeof Schemas>;

export type DbConfig = {
  url: string;
  autoMigrate?: boolean;
};

let database: Database | null = null;

export function createDatabase(config: DbConfig): Database {
  if (database) return database;

  console.log("[DB] Initializing PostgreSQL");
  database = drizzle(config.url, { schema: Schema });

  return database;
}

export function getDatabase(): Database {
  if (!database) {
    throw new Error("[DB] Database not initialized. Call createDatabase() first.");
  }
  return database;
}

export async function runMigrations(db: Database, autoMigrate = true): Promise<void> {
  if (!autoMigrate) {
    console.log("[DB] AUTO_MIGRATE=false, skipping migrations");
    return;
  }

  try {
    console.log("[DB] Running migrations...");
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);
    const migrationsFolder = join(__dirname, "..", "drizzle");

    await migrate(db, {
      migrationsFolder,
    });
    console.log("[DB] Migrations complete");
  } catch (error) {
    console.error("[DB] Migration failed:", error);
    throw error;
  }
}

export type User = typeof Schema.users.$inferSelect;
export type NewUser = typeof Schema.users.$inferInsert;
export type RefreshToken = typeof Schema.refreshTokens.$inferSelect;
export type Items = typeof Schema.items.$inferSelect;
export type NewItem = typeof Schema.items.$inferInsert;
export type Locations = typeof Schema.locations.$inferSelect;
export type NewLocation = typeof Schema.locations.$inferInsert;
export type ShoppingItems = typeof Schema.shoppingItems.$inferSelect;
export type AuditLog = typeof Schema.auditLog.$inferSelect;
export type OAuthAccount = typeof Schema.oauthAccounts.$inferSelect;
export type AppSettings = typeof Schema.appSettings.$inferSelect;
export type InviteToken = typeof Schema.inviteTokens.$inferSelect;
