import app from "./app";
import { runMigrations } from "./db";
import seed from "./db/seed";
import { env, envTemplate, isDevelopment, printEnvStatus } from "./lib/config/env";
import { mailer } from "./lib/email/mailer";
import { Logger } from "./lib/Logger";
import { LowStockScheduler } from "./lib/monitoring/lowStockMonitor";
import { startWorker } from "./lib/queue";
import { writeFileSync } from "node:fs";
import { minutesToSeconds as minutes, hoursToSeconds as hours, secondsToMilliseconds as ms } from "date-fns";

const logger = new Logger("backend");

// Print environment status in development
printEnvStatus();

await runMigrations();
// await seed();

// Initialize low stock monitoring (only in production or when email is configured)
const lowStockScheduler = new LowStockScheduler(
  isDevelopment() ? ms(minutes(30)) : ms(hours(24)), // 30 minutes in dev, 24 hours in prod
);

if (mailer) {
  lowStockScheduler.start();
}

if (isDevelopment()) {
  writeFileSync(".env.example", envTemplate);
}

const server = Bun.serve({
  port: env.PORT,
  reusePort: isDevelopment(),
  fetch: app.fetch,
});

logger.info(`Backend is running ${server.url}`);

startWorker();

// Graceful shutdown
process.on("SIGINT", () => {
  logger.debug("\n🛑 Received SIGINT, shutting down gracefully...");
  lowStockScheduler.stop();
  process.exit(0);
});

process.on("SIGTERM", () => {
  logger.debug("\n🛑 Received SIGTERM, shutting down gracefully...");
  lowStockScheduler.stop();
  process.exit(0);
});
