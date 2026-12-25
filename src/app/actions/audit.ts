"use server";

import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { getCachedSession } from "@/lib/session";
import { and, desc, eq, sql } from "drizzle-orm";

export interface AuditLogItem {
  id: string;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: string | null;
  createdAt: string;
}

export async function getAuditLogs(params?: {
  entityType?: string;
  action?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: AuditLogItem[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const session = await getCachedSession();
  if (!session?.user) {
    return { items: [], total: 0, page: 1, totalPages: 1 };
  }

  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(50, Math.max(10, params?.limit ?? 20));
  const offset = (page - 1) * limit;

  const conditions = [eq(auditLogs.userId, session.user.id)];
  if (params?.entityType && params.entityType !== "ALL") {
    conditions.push(eq(auditLogs.entityType, params.entityType));
  }
  if (params?.action && params.action !== "ALL") {
    conditions.push(eq(auditLogs.action, params.action));
  }

  const whereClause = and(...conditions);

  const [rows, countRows] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit)
      .offset(offset)
      .execute(),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(auditLogs)
      .where(whereClause)
      .execute(),
  ]);

  const total = countRows[0]?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items: rows.map((r) => ({
      id: r.id,
      actorName: r.actorName,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      summary: r.summary,
      metadata: r.metadata,
      createdAt: r.createdAt.toISOString(),
    })),
    total,
    page,
    totalPages,
  };
}
