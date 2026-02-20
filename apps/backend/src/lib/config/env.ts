import { z } from "@hono/zod-openapi";
import { levels } from "pino";
import { Logger } from "../Logger";

type EnvMeta = {
  example?: string;
  pre?: string;
  post?: string;
  required?: boolean;
};

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "dev", "production", "prod", "test"])
    .default("development")
    .meta({ example: "development" } satisfies EnvMeta),
  LOG_LEVEL: z
    .string()
    .optional()
    .meta({
      example: "INFO",
      post: ` # ${Object.keys(levels.values)
        .map((label) => label.toUpperCase())
        .join(",")}`,
    } satisfies EnvMeta),
  PORT: z
    .string()
    .default("3000")
    .transform(Number)
    .meta({ example: "3000" } satisfies EnvMeta),
  JWT_SECRET: z
    .string()
    .min(32, "JWT_SECRET must be at least 32 characters long")
    .meta({ example: "your-super-secret-jwt-key-at-least-32-characters-long", required: true } satisfies EnvMeta),
  FRONTEND_URL: z
    .string()
    .default("http://localhost:3001,http://127.0.0.1:8080")
    .meta({ example: "http://127.0.0.1:8080", required: true, pre: "\n# Frontend URL (for CORS)\n" } satisfies EnvMeta),

  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .meta({ example: "postgres://user:password@127.0.0.1:5432/database", required: true } satisfies EnvMeta),
  AUTO_MIGRATE: z
    .string()
    .default("true")
    .transform((val) => val.toLowerCase() === "true" || val === "1")
    .meta({ example: "true" } satisfies EnvMeta),

  /**
   * Github Oauth
   */
  GITHUB_CLIENT_ID: z
    .string()
    .optional()
    .meta({ example: "your-github-client-id", pre: "\n# Github Oauth\n" } satisfies EnvMeta),
  GITHUB_CLIENT_SECRET: z
    .string()
    .optional()
    .meta({ example: "your-github-client-secret" } satisfies EnvMeta),

  /**
   * Google Oauth
   */
  GOOGLE_CLIENT_ID: z
    .string()
    .optional()
    .meta({ example: "your-google-client-id", pre: "\n# Google Oauth\n" } satisfies EnvMeta),
  GOOGLE_CLIENT_SECRET: z
    .string()
    .optional()
    .meta({ example: "your-google-client-secret" } satisfies EnvMeta),

  /**
   * Authentik Oauth
   */
  AUTHENTIK_CLIENT_ID: z
    .string()
    .optional()
    .meta({ example: "your-authentik-client-id", pre: "\n# Authentik Oauth\n" } satisfies EnvMeta),
  AUTHENTIK_CLIENT_SECRET: z
    .string()
    .optional()
    .meta({ example: "your-authentik-client-secret" } satisfies EnvMeta),
  AUTHENTIK_BASE_URL: z
    .string()
    .optional()
    .meta({ example: "https://your-authentik.domain.com" } satisfies EnvMeta),

  RATE_LIMIT_WINDOW_MS: z
    .string()
    .default("900000")
    .transform(Number)
    .meta({ example: "900000", pre: "\n# Rate Limiting\n" } satisfies EnvMeta),
  RATE_LIMIT_MAX_REQUESTS: z
    .string()
    .default("5")
    .transform(Number)
    .meta({ example: "5" } satisfies EnvMeta),
  CSRF_COOKIE_MAX_AGE: z
    .string()
    .default("86400")
    .transform(Number)
    .meta({ example: "86400", pre: "\n# CSRF Cookie\n" } satisfies EnvMeta),
  COOKIE_DOMAIN: z
    .string()
    .optional()
    .meta({ example: ".app.jospace.de" } satisfies EnvMeta),

  /**
   * Resend Email config
   */
  RESEND_API_KEY: z
    .string()
    .optional()
    .meta({ example: "re_xxxxxxxxx", pre: "\n# Config for Resend\n" } satisfies EnvMeta),
  EMAIL_FROM: z
    .string()
    .optional()
    .meta({ example: "test@example.com" } satisfies EnvMeta),
  EMAIL_FROM_NAME: z
    .string()
    .optional()
    .meta({ example: "Test" } satisfies EnvMeta),

  /**
   * RabbitMQ Queue config
   */
  RABBITMQ_URL: z
    .string()
    .optional()
    .meta({ example: "amqp://guest:guest@localhost:5672", pre: "\n# Config for RabbitMQ\n" } satisfies EnvMeta),
  QUEUE_NAME: z
    .string()
    .optional()
    .meta({ example: "default_queue" } satisfies EnvMeta),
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

function checkForEnv(envs: string[]): boolean {
  return envs.some((env) => env === Bun.env.NODE_ENV?.toLowerCase());
}

export const isProduction = () => checkForEnv(["production", "prod"]);
export const isDevelopment = () => checkForEnv(["development", "dev"]);
export const isTest = () => checkForEnv(["test"]);

export const oauthProviders = {
  github: {
    isConfigured: () => !!(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
    clientId: env.GITHUB_CLIENT_ID!,
    clientSecret: env.GITHUB_CLIENT_SECRET!,
  },
  google: {
    isConfigured: () => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    clientId: env.GOOGLE_CLIENT_ID!,
    clientSecret: env.GOOGLE_CLIENT_SECRET!,
  },
  authentik: {
    isConfigured: () => !!(env.AUTHENTIK_CLIENT_ID && env.AUTHENTIK_CLIENT_SECRET && env.AUTHENTIK_BASE_URL),
    clientId: env.AUTHENTIK_CLIENT_ID!,
    clientSecret: env.AUTHENTIK_CLIENT_SECRET!,
    baseUrl: env.AUTHENTIK_BASE_URL!,
  },
};

export const dbConfig = {
  url: env.DATABASE_URL,
  autoMigrate: env.AUTO_MIGRATE,
};

export const securityConfig = {
  jwtSecret: env.JWT_SECRET,
  rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS,
  rateLimitMaxRequests: env.RATE_LIMIT_MAX_REQUESTS,
  csrfCookieMaxAge: env.CSRF_COOKIE_MAX_AGE,
  cookieDomain: env.COOKIE_DOMAIN,
};

export const resendConfig = {
  isConfigured: () => !!(env.RESEND_API_KEY && env.EMAIL_FROM),
  apiKey: env.RESEND_API_KEY!,
  fromEmail: env.EMAIL_FROM!,
  fromEmailName: env.EMAIL_FROM_NAME || env.EMAIL_FROM,
};

function generateEnvTemplate(): string {
  const lines: string[] = ["# Storage App Environment Configuration", ""];

  for (const [key, schema] of Object.entries(envSchema.shape)) {
    const meta = schema.meta() as EnvMeta | undefined;
    const example = meta?.example ?? "value";
    const isRequired = meta?.required ?? false;
    const prefix = isRequired ? "" : "# ";

    const pre = meta?.pre ?? "";
    const post = meta?.post ?? "";

    lines.push(`${pre}${prefix}${key}=${example}${post}`);
  }

  return lines.join("\n");
}

export const envTemplate = generateEnvTemplate();

export function printEnvStatus(): void {
  if (isDevelopment()) {
    const logger = new Logger("config/env");
    logger.debug("🔧 Environment Configuration Status:");
    logger.debug(`  - Node Environment: ${env.NODE_ENV}`);
    logger.debug(`  - Port: ${env.PORT}`);
    logger.debug(`  - Database: ${env.DATABASE_URL ? "postgres" : "'No Database'"} (auto-migrate: ${dbConfig.autoMigrate})`);
    // logger.debug(`  - Email (SMTP): ${emailConfig.isConfigured() ? "✅" : "❌"}`);
    logger.debug(`  - Resend Email: ${resendConfig.isConfigured() ? "✅" : "❌"}`);
    logger.debug(`  - OAuth Providers:`);
    logger.debug(`    - GitHub: ${oauthProviders.github.isConfigured() ? "✅" : "❌"}`);
    logger.debug(`    - Google: ${oauthProviders.google.isConfigured() ? "✅" : "❌"}`);
    logger.debug(`    - Authentik: ${oauthProviders.authentik.isConfigured() ? "✅" : "❌"}`);
    logger.debug("");
  }
}
