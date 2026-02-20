import { and, eq, not, sql } from "drizzle-orm";
import { db } from "../../db";
import { queueLowStockNotification } from "../email/mailer";
import { Logger } from "../Logger";
import { Schema } from "@storage/database";

const logger = new Logger("LowStockMonitor");

interface LowStockItem {
  id: number;
  name: string;
  location: string;
  amount: number;
  minimum: number;
}

/**
 * Check for items that are running low on stock
 */
export async function checkLowStockItems(): Promise<LowStockItem[]> {
  try {
    // Query to find items where amount is less than or equal to minimum and minimum > 0
    const lowStockItems = await db
      .select({
        id: Schema.items.id,
        name: Schema.items.name,
        locationId: Schema.items.locationId,
        location: Schema.locations.name,
        amount: Schema.items.amount,
        minimum: Schema.items.minimum,
      })
      .from(Schema.items)
      .leftJoin(Schema.locations, eq(Schema.items.id, Schema.locations.id))
      .where(
        and(
          not(sql`${Schema.items.minimum} IS NULL`), // minimum is not null
          sql`${Schema.items.minimum} > 0`, // minimum is greater than 0
          sql`${Schema.items.amount} <= ${Schema.items.minimum}`, // amount is less than or equal to minimum
        ),
      );

    return lowStockItems.map(
      (item) =>
        ({
          id: item.id,
          name: item.name,
          location: item.location ?? item.locationId!.toString(),
          amount: item.amount,
          minimum: item.minimum!,
        }) satisfies LowStockItem,
    );
  } catch (error) {
    logger.error("Error checking low stock items:", error);
    return [];
  }
}

/**
 * Get all admin users who have opted in to low stock notifications
 */
async function getAdminUsers(): Promise<string[]> {
  try {
    const adminUsers = await db
      .select({ email: Schema.users.email })
      .from(Schema.users)
      .where(and(eq(Schema.users.role, "ADMIN"), eq(Schema.users.lowStockNotify, true), eq(Schema.users.emailNotify, true)));

    return adminUsers.map((user) => user.email);
  } catch (error) {
    logger.error("Error getting admin users:", error);
    return [];
  }
}

/**
 * Send low stock notifications to admin users
 */
export async function sendLowStockNotifications() {
  const lowStockItems = await checkLowStockItems();

  if (lowStockItems.length === 0) {
    logger.debug("✅ No low stock items found");
    return;
  }

  const adminEmails = await getAdminUsers();

  if (adminEmails.length === 0) {
    logger.debug("!  No admin users found to notify about low stock");
    return;
  }

  for (const email of adminEmails) {
    queueLowStockNotification(email, lowStockItems);
    logger.debug(`📧 Low stock notification sent to admin ${email} for ${lowStockItems.length} items`);
  }
}

/**
 * Schedule low stock check (simple interval-based scheduler)
 */
export class LowStockScheduler {
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;

  constructor(private intervalMs: number = 24 * 60 * 60 * 1000) {} // Default: 24 hours

  start() {
    if (this.isRunning) {
      logger.debug("Low stock scheduler is already running");
      return;
    }

    this.isRunning = true;
    logger.debug(`🕒 Starting low stock scheduler (checking every ${Math.round(this.intervalMs / 1000 / 60)} minutes)`);

    // Run immediately on start
    // this.runCheck();

    // Schedule periodic checks
    this.intervalId = setInterval(() => {
      this.runCheck();
    }, this.intervalMs);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    logger.info("🛑 Low stock scheduler stopped");
  }

  private async runCheck() {
    logger.debug("🔍 Running scheduled low stock check...");
    try {
      await sendLowStockNotifications();
    } catch (error) {
      logger.error("Error during scheduled low stock check:", error);
    }
  }

  isActive(): boolean {
    return this.isRunning;
  }

  /**
   * Run check manually
   */
  async checkNow() {
    logger.debug("🔍 Running manual low stock check...");
    await sendLowStockNotifications();
  }
}

/**
 * Get statistics about low stock items
 */
export async function getLowStockStatistics(): Promise<{
  totalLowStockItems: number;
  criticalItems: number; // items with 0 amount
  itemsByLocation: Record<string, number>;
}> {
  const lowStockItems = await checkLowStockItems();

  const criticalItems = lowStockItems.filter((item) => item.amount === 0).length;

  const itemsByLocation = lowStockItems.reduce(
    (acc, item) => {
      acc[item.location] = (acc[item.location] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  return {
    totalLowStockItems: lowStockItems.length,
    criticalItems,
    itemsByLocation,
  };
}
