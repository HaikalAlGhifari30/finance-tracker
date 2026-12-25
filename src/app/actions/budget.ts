"use server";

import { db } from "@/db";
import { budgetPeriods, budgetItems, categories, transactions, recurringBills } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getCachedSession } from "@/lib/session";
import { fetchBillsOverviewForUser, type RecurringBillItem } from "@/app/actions/bills";
import { and, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { v4 as uuidv4 } from "uuid";
import { recordAuditLog } from "@/lib/audit-log";

export interface BudgetOverviewData {
  period: {
    id: string;
    userId: string;
    month: string;
    year: string;
    memberId: string | null;
    totalBudget: number;
    createdAt: Date;
    items: Array<{
      id: string;
      categoryId: string;
      categoryName: string;
      amount: number;
    }>;
  } | null;
  categoryExpenses: Record<string, number>;
  netSavings: number;
  recurringBills: RecurringBillItem[];
  billCategoryIds: string[];
}

/**
 * Returns month start/end boundaries in Asia/Jakarta (+07:00) so early-morning
 * WIB transactions on the 1st never shift to the previous month on UTC servers.
 */
function getMonthBoundsWIB(month: string, year: string) {
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  const mStr = String(m).padStart(2, "0");
  const lastDay = new Date(y, m, 0).getDate();
  const dStr = String(lastDay).padStart(2, "0");
  return {
    startDate: new Date(`${y}-${mStr}-01T00:00:00+07:00`),
    endDate: new Date(`${y}-${mStr}-${dStr}T23:59:59.999+07:00`),
  };
}

/**
 * Fetches budget period, items, category expenses, and budget-funded savings
 * in a single server-side roundtrip without duplicate auth checks.
 */
export async function fetchBudgetOverviewForUser(
  userId: string,
  month: string,
  year: string,
  memberId?: string
): Promise<BudgetOverviewData> {
  const { startDate, endDate } = getMonthBoundsWIB(month, year);
  const normalizedMemberId = memberId && memberId !== "all" ? memberId : undefined;

  const [periodRows, expenses, savings, billsOverview] = await Promise.all([
    db
      .select()
      .from(budgetPeriods)
      .where(
        and(
          eq(budgetPeriods.userId, userId),
          eq(budgetPeriods.month, month),
          eq(budgetPeriods.year, year),
          normalizedMemberId
            ? eq(budgetPeriods.memberId, normalizedMemberId)
            : sql`${budgetPeriods.memberId} IS NULL`
        )
      )
      .limit(1)
      .execute(),
    db
      .select({
        categoryId: transactions.categoryId,
        totalAmount: sql<string>`sum(${transactions.amount})`.as("totalAmount"),
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.type, "EXPENSE"),
          sql`COALESCE(${transactions.description}, '') NOT LIKE '[TAGIHAN]%'`,
          sql`${transactions.date} >= ${startDate} AND ${transactions.date} <= ${endDate}`,
          normalizedMemberId ? eq(transactions.memberId, normalizedMemberId) : undefined
        )
      )
      .groupBy(transactions.categoryId)
      .execute(),
    db
      .select({
        type: transactions.type,
        totalAmount: sql<string>`sum(${transactions.amount})`.as("totalAmount"),
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          sql`${transactions.type} IN ('SAVING', 'WITHDRAWAL')`,
          sql`${transactions.date} >= ${startDate} AND ${transactions.date} <= ${endDate}`,
          sql`${transactions.description} LIKE '[DARI_BUDGET]%'`,
          normalizedMemberId ? eq(transactions.memberId, normalizedMemberId) : undefined
        )
      )
      .groupBy(transactions.type)
      .execute(),
    fetchBillsOverviewForUser(
      userId,
      parseInt(month),
      parseInt(year),
      normalizedMemberId
    ),
  ]);

  const period = periodRows[0];
  let formattedPeriod: BudgetOverviewData["period"] = null;

  if (period) {
    const items = await db
      .select({
        id: budgetItems.id,
        categoryId: budgetItems.categoryId,
        categoryName: categories.name,
        amount: budgetItems.amount,
      })
      .from(budgetItems)
      .innerJoin(categories, eq(budgetItems.categoryId, categories.id))
      .where(eq(budgetItems.periodId, period.id))
      .execute();

    formattedPeriod = {
      ...period,
      totalBudget: Number(period.totalBudget),
      items: items.map((item) => ({
        ...item,
        amount: Number(item.amount),
      })),
    };
  }

  const categoryExpenses = expenses.reduce((acc, curr) => {
    if (curr.categoryId) {
      acc[curr.categoryId] = Number(curr.totalAmount);
    }
    return acc;
  }, {} as Record<string, number>);

  let totalSavings = 0;
  let totalWithdrawals = 0;
  for (const item of savings) {
    if (item.type === "SAVING") totalSavings = Number(item.totalAmount);
    if (item.type === "WITHDRAWAL") totalWithdrawals = Number(item.totalAmount);
  }

  const activeRecurringBills = billsOverview.bills.filter((b) => b.isActive);
  const billCategoryIds = Array.from(
    new Set(
      activeRecurringBills
        .map((b) => b.categoryId)
        .filter((id): id is string => Boolean(id))
    )
  );

  return {
    period: formattedPeriod,
    categoryExpenses,
    netSavings: totalSavings - totalWithdrawals,
    recurringBills: activeRecurringBills,
    billCategoryIds,
  };
}

export async function getBudgetOverview(month: string, year: string, memberId?: string): Promise<BudgetOverviewData> {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  return fetchBudgetOverviewForUser(session.user.id, month, year, memberId);
}

export async function getBudgetPeriod(month: string, year: string, memberId?: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  const [period] = await db
    .select()
    .from(budgetPeriods)
    .where(
      and(
        eq(budgetPeriods.userId, userId),
        eq(budgetPeriods.month, month),
        eq(budgetPeriods.year, year),
        memberId ? eq(budgetPeriods.memberId, memberId) : sql`${budgetPeriods.memberId} IS NULL`
      )
    )
    .limit(1)
    .execute();

  if (!period) return null;

  const items = await db
    .select({
      id: budgetItems.id,
      categoryId: budgetItems.categoryId,
      categoryName: categories.name,
      amount: budgetItems.amount,
    })
    .from(budgetItems)
    .innerJoin(categories, eq(budgetItems.categoryId, categories.id))
    .where(eq(budgetItems.periodId, period.id))
    .execute();

  return {
    ...period,
    totalBudget: Number(period.totalBudget),
    items: items.map(item => ({
      ...item,
      amount: Number(item.amount)
    }))
  };
}

export async function createBudgetPeriod(month: string, year: string, copyFromPrevious: boolean = false, memberId?: string, initialTotalBudget: number = 0) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  const periodId = uuidv4();
  
  let prevTotalBudget = initialTotalBudget.toString();
  let prevItems: any[] = [];

  if (copyFromPrevious) {
    // Logic to find previous month
    let prevMonth = parseInt(month) - 1;
    let prevYear = parseInt(year);
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear -= 1;
    }

    const [prevPeriod] = await db
      .select()
      .from(budgetPeriods)
      .where(
        and(
          eq(budgetPeriods.userId, userId),
          eq(budgetPeriods.month, prevMonth.toString()),
          eq(budgetPeriods.year, prevYear.toString())
        )
      )
      .orderBy(sql`CASE WHEN ${budgetPeriods.memberId} = ${memberId || ''} THEN 1 WHEN ${budgetPeriods.memberId} IS NULL THEN 2 ELSE 3 END`)
      .limit(1)
      .execute();

    if (prevPeriod) {
      prevTotalBudget = prevPeriod.totalBudget;
      const [rawPrevItems, activeBillCategories] = await Promise.all([
        db
          .select()
          .from(budgetItems)
          .where(eq(budgetItems.periodId, prevPeriod.id))
          .execute(),
        db
          .select({ categoryId: recurringBills.categoryId })
          .from(recurringBills)
          .where(
            and(
              eq(recurringBills.userId, userId),
              eq(recurringBills.isActive, true),
              memberId ? eq(recurringBills.memberId, memberId) : undefined
            )
          )
          .execute(),
      ]);
      const excludedIds = new Set(
        activeBillCategories
          .map((b) => b.categoryId)
          .filter((id): id is string => Boolean(id))
      );
      prevItems = rawPrevItems.filter((item) => !excludedIds.has(item.categoryId));
    }
  }

  // Remove any existing empty period for this month/year first to prevent duplication
  await db.delete(budgetPeriods).where(
    and(
      eq(budgetPeriods.userId, userId),
      eq(budgetPeriods.month, month),
      eq(budgetPeriods.year, year),
      memberId ? eq(budgetPeriods.memberId, memberId) : sql`${budgetPeriods.memberId} IS NULL`
    )
  ).execute();

  await db.insert(budgetPeriods).values({
    id: periodId,
    userId,
    month,
    year,
    memberId: memberId || null,
    totalBudget: prevTotalBudget,
    createdAt: new Date(),
  }).execute();

  if (copyFromPrevious && prevItems.length > 0) {
    await db.insert(budgetItems).values(
      prevItems.map(item => ({
        id: uuidv4(),
        periodId,
        categoryId: item.categoryId,
        amount: item.amount,
      }))
    ).execute();
  }

  await recordAuditLog({
    userId,
    actorName: session.user.name,
    action: "CREATE",
    entityType: "BUDGET",
    entityId: periodId,
    summary: `Buat periode budget ${month}/${year}`,
    metadata: { month, year, copyFromPrevious, totalBudget: Number(prevTotalBudget) },
  });

  revalidatePath("/dashboard/budget");
  return periodId;
}

export async function updateBudgetPeriodTotal(periodId: string, totalBudget: number) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) throw new Error("Unauthorized");

  await db.update(budgetPeriods)
    .set({ totalBudget: totalBudget.toString() })
    .where(eq(budgetPeriods.id, periodId))
    .execute();

  await recordAuditLog({
    userId: session.user.id,
    actorName: session.user.name,
    action: "UPDATE",
    entityType: "BUDGET",
    entityId: periodId,
    summary: `Ubah total budget menjadi Rp ${totalBudget.toLocaleString("id-ID")}`,
    metadata: { totalBudget },
  });

  revalidatePath("/dashboard/budget");
}

export async function deleteBudgetPeriod(periodId: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) throw new Error("Unauthorized");

  await db.delete(budgetItems).where(eq(budgetItems.periodId, periodId)).execute();
  await db.delete(budgetPeriods).where(eq(budgetPeriods.id, periodId)).execute();

  await recordAuditLog({
    userId: session.user.id,
    actorName: session.user.name,
    action: "DELETE",
    entityType: "BUDGET",
    entityId: periodId,
    summary: "Hapus periode budget",
  });

  revalidatePath("/dashboard/budget");
}

export async function upsertBudgetItems(periodId: string, items: { categoryId: string; amount: number }[]) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) throw new Error("Unauthorized");

  // Simple approach: delete existing and insert new
  await db.delete(budgetItems).where(eq(budgetItems.periodId, periodId)).execute();

  if (items.length > 0) {
    await db.insert(budgetItems).values(
      items.map(item => ({
        id: uuidv4(),
        periodId,
        categoryId: item.categoryId,
        amount: item.amount.toString(),
      }))
    ).execute();
  }

  await recordAuditLog({
    userId: session.user.id,
    actorName: session.user.name,
    action: "UPDATE",
    entityType: "BUDGET",
    entityId: periodId,
    summary: `Simpan alokasi ${items.length} kategori budget`,
    metadata: { itemCount: items.length },
  });

  revalidatePath("/dashboard/budget");
}

export async function getCategoryExpensesForPeriod(month: string, year: string, memberId?: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  // We need to calculate total expenses per category for this month/year
  // Using transactions table
  const { startDate, endDate } = getMonthBoundsWIB(month, year);

  const expenses = await db
    .select({
      categoryId: transactions.categoryId,
      totalAmount: sql<string>`sum(${transactions.amount})`.as("totalAmount"),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, "EXPENSE"),
        sql`${transactions.date} >= ${startDate} AND ${transactions.date} <= ${endDate}`,
        memberId ? eq(transactions.memberId, memberId) : undefined
      )
    )
    .groupBy(transactions.categoryId)
    .execute();

  return expenses.reduce((acc, curr) => {
    if (curr.categoryId) {
      acc[curr.categoryId] = Number(curr.totalAmount);
    }
    return acc;
  }, {} as Record<string, number>);
}

export async function getBudgetPeriodSavings(month: string, year: string, memberId?: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  const { startDate, endDate } = getMonthBoundsWIB(month, year);

  // Only count savings that were explicitly taken from budget (marked with [DARI_BUDGET] prefix)
  const savings = await db
    .select({
      type: transactions.type,
      totalAmount: sql<string>`sum(${transactions.amount})`.as("totalAmount"),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        sql`${transactions.type} IN ('SAVING', 'WITHDRAWAL')`,
        sql`${transactions.date} >= ${startDate} AND ${transactions.date} <= ${endDate}`,
        sql`${transactions.description} LIKE '[DARI_BUDGET]%'`,
        memberId ? eq(transactions.memberId, memberId) : undefined
      )
    )
    .groupBy(transactions.type)
    .execute();

  let totalSavings = 0;
  let totalWithdrawals = 0;

  savings.forEach(item => {
    if (item.type === 'SAVING') totalSavings = Number(item.totalAmount);
    if (item.type === 'WITHDRAWAL') totalWithdrawals = Number(item.totalAmount);
  });

  return { totalSavings, totalWithdrawals };
}
