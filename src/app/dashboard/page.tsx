import { GlassCard } from "@/components/ui/GlassCard";
import { db } from "@/db";
import { transactions, categories, goals, accounts as accountsTable, members as membersTable, goldAssets, user as userTable } from "@/db/schema";
import { getCachedSession } from "@/lib/session";
import { eq, desc, sql, and } from "drizzle-orm";
import { redirect } from "next/navigation";
import { TrendingUp, TrendingDown, Wallet, ArrowRight, Trophy, Sparkles, CreditCard, Calendar, List } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import ActivityLogClient from "./ActivityLogClient";
import DashboardClientPage from "./DashboardClientPage";
import { getMembers } from "@/app/actions/members";
import { fetchDebtsOverviewForUser } from "@/app/actions/debts";
import { fetchBillsOverviewForUser } from "@/app/actions/bills";
import { fetchBudgetOverviewForUser } from "@/app/actions/budget";
import { buildDueReminders, getTodayWib } from "@/lib/due-reminders";
import { computeBudgetAlerts } from "@/lib/budget-alerts";

export default async function DashboardPage() {
  const session = await getCachedSession();

  if (!session?.user) redirect("/");

  const userId = session.user.id;
  const todayWib = getTodayWib();
  const daysInCurrentMonth = new Date(todayWib.year, todayWib.month, 0).getDate();
  const crossesMonthEnd = todayWib.day + 3 > daysInCurrentMonth;
  const nextMonth = todayWib.month === 12 ? 1 : todayWib.month + 1;
  const nextYear = todayWib.month === 12 ? todayWib.year + 1 : todayWib.year;

  const [members, rawAccounts, allUserTransactions, recentActivities, [goalData], ownedGold, debtsOverview, [userPref], currentBillsOverview, nextBillsOverview, currentBudgetOverview] = await Promise.all([
    getMembers(),
    db.select().from(accountsTable).where(eq(accountsTable.userId, userId)).execute(),
    db.select({
      amount: transactions.amount,
      date: transactions.date,
      type: transactions.type,
      goalId: transactions.goalId,
      destinationGoalId: transactions.destinationGoalId,
      accountId: transactions.accountId,
      destinationAccountId: transactions.destinationAccountId,
    }).from(transactions).where(eq(transactions.userId, userId)).execute(),
    db.select({
      id: transactions.id,
      amount: transactions.amount,
      description: transactions.description,
      date: transactions.date,
      type: transactions.type,
      categoryName: categories.name,
      accountName: sql<string>`CASE WHEN ${transactions.accountId} IS NULL AND ${transactions.type} IN ('EXPENSE', 'SAVING', 'WITHDRAWAL', 'ALLOCATION') THEN 'Tabungan' ELSE COALESCE(${accountsTable.name}, '(Dihapus)') END`,
      memberName: membersTable.name,
      memberId: sql<string>`COALESCE(${transactions.memberId}, ${accountsTable.memberId})`,
      createdAt: transactions.createdAt,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(accountsTable, eq(transactions.accountId, accountsTable.id))
    .leftJoin(membersTable, eq(transactions.memberId, membersTable.id))
    .where(eq(transactions.userId, userId))
    .orderBy(desc(transactions.date), desc(transactions.createdAt))
    .limit(200)
    .execute(),
    db.select().from(goals).where(and(eq(goals.userId, userId), eq(goals.isMain, true))).limit(1).execute(),
    db.select({
      purchasePrice: goldAssets.purchasePrice,
    }).from(goldAssets).where(and(eq(goldAssets.userId, userId), eq(goldAssets.status, "OWNED"))).execute(),
    fetchDebtsOverviewForUser(userId),
    db.select({ menuOrder: userTable.menuOrder }).from(userTable).where(eq(userTable.id, userId)).limit(1).execute(),
    fetchBillsOverviewForUser(userId, todayWib.month, todayWib.year),
    crossesMonthEnd
      ? fetchBillsOverviewForUser(userId, nextMonth, nextYear)
      : Promise.resolve(null),
    fetchBudgetOverviewForUser(userId, String(todayWib.month), String(todayWib.year)),
  ]);

  // Single O(N) pass over allUserTransactions for account balances + savings pool
  const accountBalanceMap = new Map<string, number>();
  let totalSavingsPool = 0;

  for (const t of allUserTransactions) {
    const amount = Number(t.amount) || 0;
    if (t.type === "INCOME" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) + amount);
    } else if (t.type === "EXPENSE") {
      if (t.accountId) {
        accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) - amount);
      } else {
        totalSavingsPool -= amount;
      }
    } else if (t.type === "DEBT_IN" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) + amount);
    } else if (t.type === "DEBT_OUT" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) - amount);
    } else if (t.type === "TRANSFER") {
      if (t.destinationAccountId) {
        accountBalanceMap.set(
          t.destinationAccountId,
          (accountBalanceMap.get(t.destinationAccountId) || 0) + amount
        );
      }
      if (t.accountId) {
        accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) - amount);
      }
    } else if (t.type === "SAVING") {
      totalSavingsPool += amount;
      if (t.accountId) {
        accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) - amount);
      }
    } else if (t.type === "WITHDRAWAL") {
      totalSavingsPool -= amount;
      if (t.destinationAccountId) {
        accountBalanceMap.set(
          t.destinationAccountId,
          (accountBalanceMap.get(t.destinationAccountId) || 0) + amount
        );
      }
    }
  }

  const accounts = rawAccounts.map((acc) => ({
    ...acc,
    balance: accountBalanceMap.get(acc.id) || 0,
  }));

  const liquidAssets = accounts.reduce((acc, curr) => acc + curr.balance, 0);

  const totalGoldValue = ownedGold.reduce((sum, g) => sum + (Number(g.purchasePrice) || 0), 0);
  const liquidTotal = liquidAssets + totalSavingsPool;
  const totalAssets = liquidTotal + totalGoldValue;
  const totalPayable = debtsOverview.summary.totalPayableRemaining;

  let mainGoal = null;
  if (goalData) {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const goalTxs = allUserTransactions
      .filter(t => t.goalId === goalData.id || t.destinationGoalId === goalData.id);

    const calcGoalDelta = (t: typeof allUserTransactions[number]) => {
      const amount = Number(t.amount);
      if (t.destinationGoalId === goalData.id) return amount;
      if (t.goalId === goalData.id) {
        if (t.type === 'SAVING' || t.type === 'TRANSFER') return amount;
        if (t.type === 'WITHDRAWAL') return -amount;
        if (t.type === 'EXPENSE' && !t.accountId) return -amount;
        if (t.type === 'ALLOCATION') {
          if (t.destinationGoalId) return -amount;
          return amount;
        }
      }
      return 0;
    };

    const goalBalance = goalTxs.reduce((sum, t) => sum + calcGoalDelta(t), 0);
    const savedThisMonth = Math.max(
      0,
      goalTxs
        .filter(t => {
          const d = new Date(t.date);
          return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        })
        .reduce((sum, t) => sum + calcGoalDelta(t), 0)
    );

    mainGoal = {
      ...goalData,
      balance: goalBalance,
      savedThisMonth,
    };
  }

  let initialMenuOrder: string[] | null = null;
  if (userPref?.menuOrder) {
    try {
      const parsed = JSON.parse(userPref.menuOrder);
      if (Array.isArray(parsed)) {
        initialMenuOrder = parsed.filter((x): x is string => typeof x === "string");
      }
    } catch {
      initialMenuOrder = null;
    }
  }

  const dueReminders = buildDueReminders({
    today: todayWib,
    currentMonthBills: currentBillsOverview.bills,
    currentMonth: todayWib.month,
    currentYear: todayWib.year,
    nextMonthBills: nextBillsOverview?.bills ?? [],
    nextMonth: crossesMonthEnd ? nextMonth : undefined,
    nextYear: crossesMonthEnd ? nextYear : undefined,
    debts: debtsOverview.items,
    maxDaysAhead: 3,
  });

  // Compute current-month budget alerts (>=80% warning / >=100% overbudget) for Bell popup
  const budgetAlerts = (() => {
    const period = currentBudgetOverview.period;
    if (!period || !period.items || period.items.length === 0) return [];
    const billCatSet = new Set(currentBudgetOverview.billCategoryIds);
    const flexItems = period.items.filter((i) => !billCatSet.has(i.categoryId));
    const allocatedSum = flexItems.reduce((s, i) => s + i.amount, 0);
    const adjustedTotal = Math.max(0, period.totalBudget - currentBudgetOverview.netSavings);
    const scaledItems =
      allocatedSum > 0 && adjustedTotal > 0
        ? flexItems.map((item, idx) => {
            if (idx === flexItems.length - 1) {
              const prevSum = flexItems
                .slice(0, idx)
                .reduce((s, p) => s + Math.max(0, Math.round(((p.amount * adjustedTotal) / allocatedSum) / 1000) * 1000), 0);
              return { ...item, amount: Math.max(0, adjustedTotal - prevSum) };
            }
            return {
              ...item,
              amount: Math.max(0, Math.round(((item.amount * adjustedTotal) / allocatedSum) / 1000) * 1000),
            };
          })
        : flexItems;
    return computeBudgetAlerts(scaledItems, currentBudgetOverview.categoryExpenses);
  })();

  return (
    <DashboardClientPage 
      initialActivities={recentActivities} 
      user={session.user} 
      totalAssets={totalAssets}
      totalSavingsPool={totalSavingsPool}
      totalGoldValue={totalGoldValue}
      liquidTotal={liquidTotal}
      totalPayable={totalPayable}
      mainGoal={mainGoal}
      accounts={accounts}
      members={members}
      initialMenuOrder={initialMenuOrder}
      dueReminders={dueReminders}
      budgetAlerts={budgetAlerts}
    />
  );
}
