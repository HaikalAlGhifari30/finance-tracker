"use server";

import { db } from "@/db";
import {
  transactions,
  categories,
  accounts as accountsTable,
  members as membersTable,
  goldAssets,
  budgetPeriods,
  budgetItems,
  debts as debtsTable,
} from "@/db/schema";
import { getCachedSession } from "@/lib/session";
import { getAccounts } from "@/app/actions/accounts";
import { fetchBillsOverviewForUser } from "@/app/actions/bills";
import { fetchDebtsOverviewForUser } from "@/app/actions/debts";
import { and, desc, eq, sql } from "drizzle-orm";

export interface MonthlyTrendPoint {
  month: number;
  label: string;
  income: number;
  expense: number;
}

export interface NetWorthTrendPoint {
  key: string;
  year: number;
  month: number;
  label: string;
  fullLabel: string;
  liquidAssets: number;
  savingsPool: number;
  goldValue: number;
  payableDebt: number;
  netWorth: number;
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

export interface ReportComparison {
  prevLabel: string;
  incomeChangePct: number | null;
  expenseChangePct: number | null;
  netChangePct: number | null;
  savingRateDiff: number | null;
}

export interface ReportBudgetSummary {
  totalAllocated: number;
  totalSpent: number;
  safeCount: number;
  overCount: number;
  totalItems: number;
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
  comparison: ReportComparison;
  monthlyTrend: MonthlyTrendPoint[];
  netWorthTrend: NetWorthTrendPoint[];
  topCategories: CategoryBreakdownItem[];
  incomeCategories: CategoryBreakdownItem[];
  budgetSummary: ReportBudgetSummary;
  snapshot: {
    liquidAssets: number;
    savingsPool: number;
    totalGoldValue: number;
    totalGoldWeight: number;
    totalPayable: number;
    totalReceivable: number;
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

function calcPctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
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

  const needsPrevYear = viewMode === "yearly" || month === 1;
  const prevYearStart = new Date(`${year - 1}-01-01T00:00:00+07:00`);
  const prevYearEnd = new Date(`${year - 1}-12-31T23:59:59.999+07:00`);

  const [
    yearTxRows,
    prevYearTxRows,
    userAccounts,
    allGoldRows,
    billsOverview,
    debtsOverview,
    allTxForNetWorth,
    budgetPeriodRows,
    debtCreatedRows,
  ] = await Promise.all([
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
    needsPrevYear
      ? db
          .select({
            amount: transactions.amount,
            date: transactions.date,
            type: transactions.type,
            memberId: sql<string>`COALESCE(${transactions.memberId}, ${accountsTable.memberId})`,
          })
          .from(transactions)
          .leftJoin(accountsTable, eq(transactions.accountId, accountsTable.id))
          .where(
            and(
              eq(transactions.userId, userId),
              sql`${transactions.date} >= ${prevYearStart} AND ${transactions.date} <= ${prevYearEnd}`
            )
          )
          .execute()
      : Promise.resolve([]),
    getAccounts(normalizedMemberId),
    db
      .select({
        purchasePrice: goldAssets.purchasePrice,
        weight: goldAssets.weight,
        purchaseDate: goldAssets.purchaseDate,
        status: goldAssets.status,
        saleDate: goldAssets.saleDate,
      })
      .from(goldAssets)
      .where(
        and(
          eq(goldAssets.userId, userId),
          normalizedMemberId ? eq(goldAssets.memberId, normalizedMemberId) : undefined
        )
      )
      .execute(),
    fetchBillsOverviewForUser(userId, month, year, normalizedMemberId),
    fetchDebtsOverviewForUser(userId, normalizedMemberId),
    db
      .select({
        amount: transactions.amount,
        type: transactions.type,
        date: transactions.date,
        accountId: transactions.accountId,
        destinationAccountId: transactions.destinationAccountId,
        memberId: transactions.memberId,
      })
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .execute(),
    viewMode === "monthly"
      ? db
          .select({
            id: budgetPeriods.id,
            memberId: budgetPeriods.memberId,
          })
          .from(budgetPeriods)
          .where(
            and(
              eq(budgetPeriods.userId, userId),
              eq(budgetPeriods.month, String(month)),
              eq(budgetPeriods.year, String(year))
            )
          )
          .execute()
      : Promise.resolve([]),
    db
      .select({
        id: debtsTable.id,
        createdAt: debtsTable.createdAt,
      })
      .from(debtsTable)
      .where(
        and(
          eq(debtsTable.userId, userId),
          eq(debtsTable.type, "PAYABLE"),
          normalizedMemberId ? eq(debtsTable.memberId, normalizedMemberId) : undefined
        )
      )
      .execute(),
  ]);

  const ownedGold = allGoldRows.filter((g) => g.status === "OWNED");
  const savingsTxRows = allTxForNetWorth.filter(
    (t) =>
      t.type === "SAVING" ||
      t.type === "WITHDRAWAL" ||
      (t.type === "EXPENSE" && !t.accountId)
  );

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
  const incomeCategoryTotals = new Map<string, { name: string; amount: number }>();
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
      const catId = tx.categoryId || "income-uncategorized";
      const catName = tx.categoryName || "Pemasukan";
      const prevInc = incomeCategoryTotals.get(catId);
      incomeCategoryTotals.set(catId, {
        name: catName,
        amount: (prevInc?.amount || 0) + amt,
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

  const incomeCategories: CategoryBreakdownItem[] = Array.from(incomeCategoryTotals.entries())
    .map(([categoryId, val]) => ({
      categoryId,
      categoryName: val.name,
      amount: val.amount,
      percentage:
        totalIncome > 0 ? Math.round((val.amount / totalIncome) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Previous period comparison
  let prevIncome = 0;
  let prevExpense = 0;
  let prevLabel = "";
  if (viewMode === "yearly") {
    prevLabel = String(year - 1);
    const filteredPrev = normalizedMemberId
      ? prevYearTxRows.filter((t) => t.memberId === normalizedMemberId)
      : prevYearTxRows;
    for (const tx of filteredPrev) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === "INCOME") prevIncome += amt;
      if (tx.type === "EXPENSE") prevExpense += amt;
    }
  } else {
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    prevLabel = `${MONTH_SHORT_LABELS[prevMonth - 1]} ${prevYear}`;
    const sourceRows =
      month === 1
        ? normalizedMemberId
          ? prevYearTxRows.filter((t) => t.memberId === normalizedMemberId)
          : prevYearTxRows
        : filteredYearTxs;
    for (const tx of sourceRows) {
      const { month: txM } = getWibYearMonth(new Date(tx.date));
      if (txM !== prevMonth) continue;
      const amt = Number(tx.amount) || 0;
      if (tx.type === "INCOME") prevIncome += amt;
      if (tx.type === "EXPENSE") prevExpense += amt;
    }
  }
  const prevNet = prevIncome - prevExpense;
  const prevSavingRate =
    prevIncome > 0
      ? Math.max(-100, Math.min(100, Math.round((prevNet / prevIncome) * 100)))
      : null;

  const comparison: ReportComparison = {
    prevLabel,
    incomeChangePct: calcPctChange(totalIncome, prevIncome),
    expenseChangePct: calcPctChange(totalExpense, prevExpense),
    netChangePct: calcPctChange(netCashflow, prevNet),
    savingRateDiff: prevSavingRate !== null && totalIncome > 0 ? savingRate - prevSavingRate : null,
  };

  // Savings pool calculation (matches Dashboard logic)
  const savingsPool = savingsTxRows
    .filter((t) => !normalizedMemberId || t.memberId === normalizedMemberId)
    .reduce((sum, t) => {
      const amt = Number(t.amount) || 0;
      if (t.type === "SAVING") return sum + amt;
      if (t.type === "WITHDRAWAL") return sum - amt;
      if (t.type === "EXPENSE" && !t.accountId) return sum - amt;
      return sum;
    }, 0);

  // Budget/Alokasi summary for monthly mode
  let budgetSummary: ReportBudgetSummary = {
    totalAllocated: 0,
    totalSpent: 0,
    safeCount: 0,
    overCount: 0,
    totalItems: 0,
  };
  if (viewMode === "monthly" && budgetPeriodRows.length > 0) {
    const matchedPeriod = normalizedMemberId
      ? budgetPeriodRows.find((p) => p.memberId === normalizedMemberId)
      : budgetPeriodRows.find((p) => !p.memberId) || budgetPeriodRows[0];
    if (matchedPeriod) {
      const items = await db
        .select({
          categoryId: budgetItems.categoryId,
          amount: budgetItems.amount,
        })
        .from(budgetItems)
        .where(eq(budgetItems.periodId, matchedPeriod.id))
        .execute();

      let totalAllocated = 0;
      let totalSpent = 0;
      let safeCount = 0;
      let overCount = 0;
      for (const item of items) {
        const allocated = Number(item.amount) || 0;
        const spent = categoryTotals.get(item.categoryId)?.amount || 0;
        totalAllocated += allocated;
        totalSpent += spent;
        if (spent > allocated) overCount += 1;
        else safeCount += 1;
      }
      budgetSummary = {
        totalAllocated,
        totalSpent,
        safeCount,
        overCount,
        totalItems: items.length,
      };
    }
  }

  const liquidAssets = userAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const totalGoldValue = ownedGold.reduce(
    (s, g) => s + (Number(g.purchasePrice) || 0),
    0
  );
  const totalGoldWeight = ownedGold.reduce((s, g) => s + (Number(g.weight) || 0), 0);

  // Build 12-month historical Net Worth Trend ending at selected period
  const nowWib = getWibYearMonth(new Date());
  const trendEndYear = year;
  const trendEndMonth =
    viewMode === "yearly"
      ? year === nowWib.year
        ? nowWib.month
        : 12
      : month;

  const accountIdSet = new Set(userAccounts.map((a) => a.id));
  const debtCreatedMap = new Map(
    debtCreatedRows.map((d) => [d.id, new Date(d.createdAt).getTime()])
  );
  const payableDebts = debtsOverview.items.filter((d) => d.type === "PAYABLE");

  const netWorthTrend: NetWorthTrendPoint[] = [];
  for (let offset = 11; offset >= 0; offset--) {
    const slotDate = new Date(Date.UTC(trendEndYear, trendEndMonth - 1 - offset, 1));
    const slotYear = slotDate.getUTCFullYear();
    const slotMonth = slotDate.getUTCMonth() + 1;
    const lastDay = new Date(slotYear, slotMonth, 0).getDate();
    const mStr = String(slotMonth).padStart(2, "0");
    const dStr = String(lastDay).padStart(2, "0");
    const endMs = new Date(`${slotYear}-${mStr}-${dStr}T23:59:59.999+07:00`).getTime();

    let slotLiquid = 0;
    let slotSavings = 0;

    for (const t of allTxForNetWorth) {
      if (new Date(t.date).getTime() > endMs) continue;
      const amt = Number(t.amount) || 0;

      // Liquid account movements (exact getAccounts formula, scoped to active member's accounts)
      if (t.type === "INCOME" && t.accountId && accountIdSet.has(t.accountId)) {
        slotLiquid += amt;
      } else if (t.type === "EXPENSE" && t.accountId && accountIdSet.has(t.accountId)) {
        slotLiquid -= amt;
      } else if (t.type === "DEBT_IN" && t.accountId && accountIdSet.has(t.accountId)) {
        slotLiquid += amt;
      } else if (t.type === "DEBT_OUT" && t.accountId && accountIdSet.has(t.accountId)) {
        slotLiquid -= amt;
      } else if (t.type === "TRANSFER") {
        if (t.destinationAccountId && accountIdSet.has(t.destinationAccountId)) {
          slotLiquid += amt;
        }
        if (t.accountId && accountIdSet.has(t.accountId)) {
          slotLiquid -= amt;
        }
      } else if (t.type === "SAVING" && t.accountId && accountIdSet.has(t.accountId)) {
        slotLiquid -= amt;
      } else if (t.type === "WITHDRAWAL" && t.destinationAccountId && accountIdSet.has(t.destinationAccountId)) {
        slotLiquid += amt;
      }

      // Savings pool movements
      if (!normalizedMemberId || t.memberId === normalizedMemberId) {
        if (t.type === "SAVING") slotSavings += amt;
        else if (t.type === "WITHDRAWAL") slotSavings -= amt;
        else if (t.type === "EXPENSE" && !t.accountId) slotSavings -= amt;
      }
    }

    let slotGold = 0;
    for (const g of allGoldRows) {
      const boughtMs = new Date(g.purchaseDate).getTime();
      if (boughtMs > endMs) continue;
      if (g.status === "SOLD" && g.saleDate && new Date(g.saleDate).getTime() <= endMs) {
        continue;
      }
      slotGold += Number(g.purchasePrice) || 0;
    }

    let slotPayable = 0;
    for (const d of payableDebts) {
      const createdMs = debtCreatedMap.get(d.id) ?? 0;
      if (createdMs > endMs) continue;
      const paidUntilSlot = d.payments.reduce((sum, p) => {
        return new Date(p.paidAt).getTime() <= endMs ? sum + p.amount : sum;
      }, 0);
      slotPayable += Math.max(0, d.amount - paidUntilSlot);
    }

    const label = MONTH_SHORT_LABELS[slotMonth - 1];
    netWorthTrend.push({
      key: `${slotYear}-${mStr}`,
      year: slotYear,
      month: slotMonth,
      label,
      fullLabel: `${label} ${slotYear}`,
      liquidAssets: slotLiquid,
      savingsPool: slotSavings,
      goldValue: slotGold,
      payableDebt: slotPayable,
      netWorth: slotLiquid + slotSavings + slotGold - slotPayable,
    });
  }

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
    comparison,
    monthlyTrend,
    netWorthTrend,
    topCategories,
    incomeCategories,
    budgetSummary,
    snapshot: {
      liquidAssets,
      savingsPool,
      totalGoldValue,
      totalGoldWeight,
      totalPayable: debtsOverview.summary.totalPayableRemaining,
      totalReceivable: debtsOverview.summary.totalReceivableRemaining,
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
