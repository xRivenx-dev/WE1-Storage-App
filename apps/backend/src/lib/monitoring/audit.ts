import { eq } from "drizzle-orm";
import { db } from "../../db";
import { Schema } from "@storage/database";

type AuditLogEntry = {
  userId?: number | null;
  action: "CREATE" | "UPDATE" | "DELETE";
  tableName: string;
  recordId?: number;
  oldValue?: unknown;
  newValue?: unknown;
};

export async function createAuditLogEntry(entry: AuditLogEntry) {
  let validUserId: number | null = null;

  if (entry.userId) {
    try {
      const user = await db.select({ id: Schema.users.id }).from(Schema.users).where(eq(Schema.users.id, entry.userId)).limit(1);
      validUserId = user.length > 0 ? entry.userId : null;
    } catch {
      validUserId = null;
    }
  }

  return db.insert(Schema.auditLog).values({
    ...entry,
    userId: validUserId,
    oldValue: entry.oldValue !== undefined ? JSON.stringify(entry.oldValue) : undefined,
    newValue: entry.newValue !== undefined ? JSON.stringify(entry.newValue) : undefined,
  });
}
