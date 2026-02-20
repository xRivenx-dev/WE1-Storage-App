import { db, Schema, type User } from "../db";

type AuditLogEntry = {
  action: "CREATE" | "UPDATE" | "DELETE";
  userId: User["id"];
  tableName: string;
  recordId: number;
  oldValue?: unknown;
  newValue?: unknown;
};

export async function createAuditLogEntry(entry: AuditLogEntry): Promise<void> {
  await db.insert(Schema.auditLog).values({
    action: entry.action,
    userId: entry.userId,
    tableName: entry.tableName,
    recordId: entry.recordId,
    oldValue: entry.oldValue ? JSON.stringify(entry.oldValue) : null,
    newValue: entry.newValue ? JSON.stringify(entry.newValue) : null,
  });
}
