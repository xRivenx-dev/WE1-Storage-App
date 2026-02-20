import { defineConfig } from "drizzle-kit";

const dbEngine = process.env.DB_ENGINE as "postgres" | "pglite" | undefined;
const databaseUrl = process.env.DATABASE_URL;

if (!dbEngine || !["postgres", "pglite"].includes(dbEngine)) {
  throw new Error('DB_ENGINE must be set to "postgres" or "pglite"');
}

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "../../packages/database/src/schema.ts",
  out: "../../packages/database/drizzle",
  dbCredentials: {
    url: dbEngine === "postgres" ? databaseUrl : `file://${databaseUrl}`,
  },
});
