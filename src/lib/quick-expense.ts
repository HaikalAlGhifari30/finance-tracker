import { db } from "@/db";
import { accounts, categories, members, transactions } from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";

export interface QuickExpenseContextData {
  categories: any[];
  goals: any[];
  accounts: any[];
  members: any[];
  totalSavings: number;
}

/**
 * Single-roundtrip, zero-duplicate-auth loader for the global Quick Expense Modal.
 * Computes account balances + totalSavings in one pass over a single lean transactions query.
 */
export async function fetchQuickExpenseContextForUser(
  userId: string
): Promise<QuickExpenseContextData> {
  const [expenseCategories, userAccounts, userMembers, userTransactions] =
    await Promise.all([
      db
        .select()
        .from(categories)
        .where(and(eq(categories.userId, userId), eq(categories.type, "EXPENSE")))
        .execute(),
      db
        .select()
        .from(accounts)
        .where(eq(accounts.userId, userId))
        .execute(),
      db
        .select()
        .from(members)
        .where(and(eq(members.userId, userId), eq(members.isActive, true)))
        .orderBy(desc(members.isOwner), asc(members.createdAt))
        .execute(),
      db
        .select({
          accountId: transactions.accountId,
          destinationAccountId: transactions.destinationAccountId,
          type: transactions.type,
          amount: transactions.amount,
        })
        .from(transactions)
        .where(eq(transactions.userId, userId))
        .execute(),
    ]);

  // Single O(N) pass for both account balances and total savings pool
  const balanceMap = new Map<string, number>();
  let totalSavings = 0;

  for (const t of userTransactions) {
    const amt = Number(t.amount) || 0;
    const type = t.type;

    if (type === "INCOME" && t.accountId) {
      balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) + amt);
    } else if (type === "DEBT_IN" && t.accountId) {
      balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) + amt);
    } else if (type === "DEBT_OUT" && t.accountId) {
      balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) - amt);
    } else if (type === "EXPENSE") {
      if (t.accountId) {
        balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) - amt);
      } else {
        totalSavings -= amt;
      }
    } else if (type === "TRANSFER") {
      if (t.destinationAccountId) {
        balanceMap.set(
          t.destinationAccountId,
          (balanceMap.get(t.destinationAccountId) || 0) + amt
        );
      }
      if (t.accountId) {
        balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) - amt);
      }
    } else if (type === "SAVING") {
      totalSavings += amt;
      if (t.accountId) {
        balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) - amt);
      }
    } else if (type === "WITHDRAWAL") {
      totalSavings -= amt;
      if (t.destinationAccountId) {
        balanceMap.set(
          t.destinationAccountId,
          (balanceMap.get(t.destinationAccountId) || 0) + amt
        );
      }
    }
  }

  const accountsWithBalance = userAccounts.map((acc) => ({
    ...acc,
    balance: balanceMap.get(acc.id) || 0,
  }));

  return {
    categories: expenseCategories,
    goals: [],
    accounts: accountsWithBalance,
    members: userMembers,
    totalSavings,
  };
}
