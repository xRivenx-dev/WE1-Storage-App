import { createDatabase, type Database, runMigrations as runMigrationsBase } from "@storage/database";
import { Logger } from "../lib/Logger";
import { dbConfig } from "../lib/config/env";

let database: Database | null = null;

function initDb(): Database {
  if (database) return database;
  database = createDatabase({ url: dbConfig.url, autoMigrate: dbConfig.autoMigrate });
  return database;
}

export const db = initDb();

export async function runMigrations(): Promise<void> {
  if (!dbConfig.autoMigrate) {
    const logger = new Logger("Database");
    logger.debug("[DB] AUTO_MIGRATE=false, skipping migrations");
    return;
  }
  await runMigrationsBase(db, dbConfig.autoMigrate);
}
