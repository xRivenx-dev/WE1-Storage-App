import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  GRAPHQL_PORT: z.string().default("4000").transform(Number),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters long"),
  FRONTEND_URL: z.string().default("http://localhost:3001,http://127.0.0.1:8080"),
  DB_ENGINE: z.enum(["pglite", "postgres"]).default("pglite"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  AUTO_MIGRATE: z
    .string()
    .default("true")
    .transform((val) => val.toLowerCase() === "true" || val === "1"),
});

function parseEnv(): z.infer<typeof envSchema> {
  try {
    const rawEnv = { ...Bun.env };
    return envSchema.parse(rawEnv);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error("❌ Invalid environment configuration:");
      for (const err of error.issues) {
        console.error(`  - ${err.path.join(".")}: ${err.message}`);
      }
      console.error("\nPlease check your environment variables and try again.");
    } else {
      console.error("❌ Failed to parse environment variables:", error);
    }
    process.exit(1);
  }
}

export const env = parseEnv();

export const isProduction = () => env.NODE_ENV === "production";
export const isDevelopment = () => env.NODE_ENV === "development";
export const isTest = () => env.NODE_ENV === "test";

export const dbConfig = {
  engine: env.DB_ENGINE,
  url: env.DATABASE_URL,
  autoMigrate: env.AUTO_MIGRATE,
  isPglite: () => env.DB_ENGINE === "pglite",
  isPostgres: () => env.DB_ENGINE === "postgres",
};

export const securityConfig = {
  jwtSecret: env.JWT_SECRET,
};

export function printEnvStatus(): void {
  if (isDevelopment()) {
    console.log("🔧 GraphQL Environment Configuration:");
    console.log(`  - Node Environment: ${env.NODE_ENV}`);
    console.log(`  - GraphQL Port: ${env.GRAPHQL_PORT}`);
    console.log(`  - Database: ${dbConfig.engine} (auto-migrate: ${dbConfig.autoMigrate})`);
    console.log(`  - Frontend URL: ${env.FRONTEND_URL}`);
    console.log("");
  }
}
