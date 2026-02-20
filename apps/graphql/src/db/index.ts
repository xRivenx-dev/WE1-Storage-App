import { createDatabase, type Database, runMigrations as runMigrationsBase } from "@storage/database";
import { dbConfig } from "../lib/config/env";

export {
  type AppSettings,
  type AuditLog,
  type Database,
  type InviteToken,
  type Items,
  isDatabaseError,
  isUniqueConstraintError,
  type Locations,
  type NewItem,
  type NewLocation,
  type NewUser,
  type OAuthAccount,
  type OAuthProviders,
  type RefreshToken,
  Schema,
  type ShoppingItems,
  type User,
} from "@storage/database";

let database: Database | null = null;

function initDb(): Database {
  if (database) return database;
  database = createDatabase({ url: dbConfig.url, autoMigrate: dbConfig.autoMigrate });
  return database;
}

export const db = initDb();

export async function runMigrations(): Promise<void> {
  if (!dbConfig.autoMigrate) {
    console.log("[DB] AUTO_MIGRATE=false, skipping migrations");
    return;
  }
  await runMigrationsBase(db, dbConfig.autoMigrate);
}
