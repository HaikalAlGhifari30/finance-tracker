"use server";

import { db } from "@/db";
import {
  transactions,
  categories,
  accounts as accountsTable,
  members as membersTable,
  goldAssets,
} from "@/db/schema";
import { getCachedSession } from "@/lib/session";
import { getAccounts } from "@/app/actions/accounts";
import { fetchBillsOverviewForUser } from "@/app/actions/bills";
import { and, desc, eq, sql } from "drizzle-orm";

export interface MonthlyTrendPoint {
  month: number;
  label: string;
  income: number;
  expense: number;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  amount: number;
  percentage: number;
}

export interface ReportTransactionItem {
  id: string;
  date: string;
  type: string;
  categoryName: string;
  accountName: string;
  memberName: string;
  description: string;
  amount: number;
}

export interface ReportOverviewData {
  month: number;
  year: number;
  viewMode: "monthly" | "yearly";
  summary: {
    totalIncome: number;
    totalExpense: number;
    netCashflow: number;
    savingRate: number;
    transactionCount: number;
  };
  monthlyTrend: MonthlyTrendPoint[];
  topCategories: CategoryBreakdownItem[];
  snapshot: {
    liquidAssets: number;
    totalGoldValue: number;
    totalGoldWeight: number;
    billsTotal: number;
    billsPaid: number;
  };
  transactions: ReportTransactionItem[];
}

const MONTH_SHORT_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function getWibYearMonth(date: Date): { year: number; month: number } {
  const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
  const wibDate = new Date(wibMs);
  return {
    year: wibDate.getUTCFullYear(),
    month: wibDate.getUTCMonth() + 1,
  };
}

export async function fetchReportOverviewForUser(
  userId: string,
  month: number,
  year: number,
  viewMode: "monthly" | "yearly",
  memberId?: string
): Promise<ReportOverviewData> {
  const normalizedMemberId = memberId && memberId !== "all" ? memberId : undefined;
  const yearStart = new Date(`${year}-01-01T00:00:00+07:00`);
  const yearEnd = new Date(`${year}-12-31T23:59:59.999+07:00`);

  const [yearTxRows, userAccounts, ownedGold, billsOverview] = await Promise.all([
    db
      .select({
        id: transactions.id,
        amount: transactions.amount,
        description: transactions.description,
        date: transactions.date,
        type: transactions.type,
        categoryId: transactions.categoryId,
        categoryName: categories.name,
        accountName: sql<string>`COALESCE(${accountsTable.name}, '-')`,
        memberId: sql<string>`COALESCE(${transactions.memberId}, ${accountsTable.memberId})`,
        memberName: sql<string>`COALESCE(${membersTable.name}, '-')`,
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .leftJoin(accountsTable, eq(transactions.accountId, accountsTable.id))
      .leftJoin(membersTable, eq(transactions.memberId, membersTable.id))
      .where(
        and(
          eq(transactions.userId, userId),
          sql`${transactions.date} >= ${yearStart} AND ${transactions.date} <= ${yearEnd}`
        )
      )
      .orderBy(desc(transactions.date), desc(transactions.createdAt))
      .execute(),
    getAccounts(normalizedMemberId),
    db
      .select({
        purchasePrice: goldAssets.purchasePrice,
        weight: goldAssets.weight,
      })
      .from(goldAssets)
      .where(
        and(
          eq(goldAssets.userId, userId),
          eq(goldAssets.status, "OWNED"),
          normalizedMemberId ? eq(goldAssets.memberId, normalizedMemberId) : undefined
        )
      )
      .execute(),
    fetchBillsOverviewForUser(userId, month, year, normalizedMemberId),
  ]);

  const filteredYearTxs = normalizedMemberId
    ? yearTxRows.filter((t) => t.memberId === normalizedMemberId)
    : yearTxRows;

  const monthlyTrend: MonthlyTrendPoint[] = MONTH_SHORT_LABELS.map((label, idx) => ({
    month: idx + 1,
    label,
    income: 0,
    expense: 0,
  }));

  let totalIncome = 0;
  let totalExpense = 0;
  let transactionCount = 0;
  const categoryTotals = new Map<string, { name: string; amount: number }>();
  const periodTransactions: ReportTransactionItem[] = [];

  for (const tx of filteredYearTxs) {
    const amt = Number(tx.amount) || 0;
    const { month: txMonth } = getWibYearMonth(new Date(tx.date));

    if (txMonth >= 1 && txMonth <= 12) {
      if (tx.type === "INCOME") monthlyTrend[txMonth - 1].income += amt;
      if (tx.type === "EXPENSE") monthlyTrend[txMonth - 1].expense += amt;
    }

    const inSelectedPeriod = viewMode === "yearly" || txMonth === month;
    if (!inSelectedPeriod) continue;

    if (tx.type === "INCOME") {
      totalIncome += amt;
      transactionCount += 1;
      periodTransactions.push({
        id: tx.id,
        date: new Date(tx.date).toISOString(),
        type: tx.type,
        categoryName: tx.categoryName || "Pemasukan",
        accountName: tx.accountName || "-",
        memberName: tx.memberName || "-",
        description: tx.description || "-",
        amount: amt,
      });
    } else if (tx.type === "EXPENSE") {
      totalExpense += amt;
      transactionCount += 1;
      const catId = tx.categoryId || "uncategorized";
      const catName = tx.categoryName || "Tanpa Kategori";
      const prev = categoryTotals.get(catId);
      categoryTotals.set(catId, {
        name: catName,
        amount: (prev?.amount || 0) + amt,
      });
      periodTransactions.push({
        id: tx.id,
        date: new Date(tx.date).toISOString(),
        type: tx.type,
        categoryName: catName,
        accountName: tx.accountName || "-",
        memberName: tx.memberName || "-",
        description: tx.description || "-",
        amount: amt,
      });
    }
  }

  const netCashflow = totalIncome - totalExpense;
  const savingRate =
    totalIncome > 0
      ? Math.max(-100, Math.min(100, Math.round((netCashflow / totalIncome) * 100)))
      : 0;

  const topCategories: CategoryBreakdownItem[] = Array.from(categoryTotals.entries())
    .map(([categoryId, val]) => ({
      categoryId,
      categoryName: val.name,
      amount: val.amount,
      percentage:
        totalExpense > 0 ? Math.round((val.amount / totalExpense) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const liquidAssets = userAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const totalGoldValue = ownedGold.reduce(
    (s, g) => s + (Number(g.purchasePrice) || 0),
    0
  );
  const totalGoldWeight = ownedGold.reduce((s, g) => s + (Number(g.weight) || 0), 0);

  return {
    month,
    year,
    viewMode,
    summary: {
      totalIncome,
      totalExpense,
      netCashflow,
      savingRate,
      transactionCount,
    },
    monthlyTrend,
    topCategories,
    snapshot: {
      liquidAssets,
      totalGoldValue,
      totalGoldWeight,
      billsTotal: billsOverview.summary.totalCommitted,
      billsPaid: billsOverview.summary.totalPaid,
    },
    transactions: periodTransactions,
  };
}

export async function getReportOverview(
  month: number,
  year: number,
  viewMode: "monthly" | "yearly",
  memberId?: string
): Promise<ReportOverviewData> {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  return fetchReportOverviewForUser(session.user.id, month, year, viewMode, memberId);
}
