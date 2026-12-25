import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export type AuditAction = "CREATE" | "UPDATE" | "DELETE" | "ADJUST";
export type AuditEntityType =
  | "TRANSACTION"
  | "ACCOUNT"
  | "BILL"
  | "DEBT"
  | "GOLD"
  | "BUDGET"
  | "GOAL";

export interface RecordAuditLogInput {
  userId: string;
  actorName?: string | null;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown> | null;
}

/**
 * Serializes audit metadata safely, returning null when empty or non-serializable.
 */
export function serializeAuditMetadata(
  metadata?: Record<string, unknown> | null
): string | null {
  if (!metadata || Object.keys(metadata).length === 0) return null;
  try {
    return JSON.stringify(metadata);
  } catch {
    return null;
  }
}

/**
 * Parses stored audit metadata JSON safely.
 */
export function parseAuditMetadata(
  raw?: string | null
): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Appends an audit log entry. Never throws so primary financial mutations stay safe.
 */
export async function recordAuditLog(input: RecordAuditLogInput): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      userId: input.userId,
      actorName: input.actorName || null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId || null,
      summary: input.summary,
      metadata: serializeAuditMetadata(input.metadata),
      createdAt: new Date(),
    });
  } catch (err) {
    console.error("Audit log write failed (non-blocking):", err);
  }
}
