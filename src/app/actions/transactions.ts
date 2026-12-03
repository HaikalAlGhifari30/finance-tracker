"use server";

import { db } from "@/db";
import { transactions, categories, goals } from "@/db/schema";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq, and, sql } from "drizzle-orm";
import { getAccounts } from "./accounts";
import { getMembers } from "./members";

export async function addTransaction(data: {
  amount: number;
  description?: string;
  date: string;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'SAVING' | 'WITHDRAWAL' | 'ALLOCATION';
  categoryId?: string;
  accountId?: string;
  destinationAccountId?: string;
  goalId?: string;
  destinationGoalId?: string;
  memberId?: string;
  fromBudget?: boolean; // If true, this saving is deducted from budget allocation
}) {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session?.user) return { error: "Unauthorized" };

  if (data.type === 'SAVING' && data.fromBudget) {
    try {
      const txDate = typeof data.date === 'string' && data.date.includes('T')
        ? new Date(data.date)
        : new Date(`${data.date}T00:00:00`);
      
      const monthStr = (txDate.getMonth() + 1).toString();
      const yearStr = txDate.getFullYear().toString();
      
      const { getBudgetPeriod, getCategoryExpensesForPeriod, getBudgetPeriodSavings } = await import("./budget");
      const period = await getBudgetPeriod(monthStr, yearStr, data.memberId || undefined);
      
      if (period) {
        const [expenses, savingsData] = await Promise.all([
          getCategoryExpensesForPeriod(monthStr, yearStr, data.memberId || undefined),
          getBudgetPeriodSavings(monthStr, yearStr, data.memberId || undefined)
        ]);
        
        const totalBudget = Number(period.totalBudget) || 0;
        let totalSpent = 0;
        period.items.forEach((item: any) => {
          totalSpent += expenses[item.categoryId] || 0;
        });
        
        const netSavings = (savingsData?.totalSavings || 0) - (savingsData?.totalWithdrawals || 0);
        const adjustedTotalBudget = Math.max(0, totalBudget - netSavings);
        const sisaBudget = adjustedTotalBudget - totalSpent;
        
        if (data.amount > sisaBudget) {
          return { 
            error: `Dana yang dapat dialihkan hanya Rp ${Math.max(0, sisaBudget).toLocaleString("id-ID")} karena Rp ${totalSpent.toLocaleString("id-ID")} sudah terpakai.` 
          };
        }
      }
    } catch (err) {
      console.error("Validation error inside addTransaction:", err);
    }
  }

  try {
    // Prefix description with [DARI_BUDGET] if this saving is from budget allocation
    const finalDescription = data.type === 'SAVING' && data.fromBudget
      ? `[DARI_BUDGET] ${data.description || ''}`.trim()
      : (data.description || null);

    await db.insert(transactions).values({
      id: crypto.randomUUID(),
      amount: data.amount.toString(),
      description: finalDescription,
      date: typeof data.date === 'string'
        ? (data.date.includes('T') ? new Date(data.date) : new Date(`${data.date}T12:00:00`))
        : new Date(data.date),
      userId: session.user.id,
      type: data.type,
      categoryId: data.categoryId || null,
      accountId: data.accountId || null,
      destinationAccountId: data.destinationAccountId || null,
      goalId: data.goalId || null,
      destinationGoalId: data.destinationGoalId || null,
      memberId: data.memberId || null,
      createdAt: new Date(),
    });
    
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/income");
    revalidatePath("/dashboard/expenses");
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/savings");
    revalidatePath("/dashboard/budget");
    return { success: true };
  } catch (error: unknown) {
    console.error("Failed to add transaction:", error);
    return { error: error instanceof Error ? error.message : "Failed to add transaction" };
  }
}

export async function deleteTransaction(id: string) {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session?.user) return { error: "Unauthorized" };

  try {
    await db.delete(transactions).where(
      and(
        eq(transactions.id, id),
        eq(transactions.userId, session.user.id)
      )
    );
    
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/income");
    revalidatePath("/dashboard/expenses");
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/savings");
    return { success: true };
  } catch (error) {
    console.error("Failed to delete transaction:", error);
    return { error: "Failed to delete transaction" };
  }
}

export async function updateTransaction(id: string, data: {
  amount: number;
  description?: string;
  date: string;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'SAVING' | 'WITHDRAWAL' | 'ALLOCATION';
  categoryId?: string;
  accountId?: string;
  destinationAccountId?: string;
  goalId?: string;
  destinationGoalId?: string;
  memberId?: string;
}) {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session?.user) return { error: "Unauthorized" };

  try {
    await db.update(transactions)
      .set({
        amount: data.amount.toString(),
        description: data.description || null,
        date: typeof data.date === 'string'
          ? (data.date.includes('T') ? new Date(data.date) : new Date(`${data.date}T12:00:00`))
          : new Date(data.date),
        type: data.type,
        categoryId: data.categoryId || null,
        accountId: data.accountId || null,
        destinationAccountId: data.destinationAccountId || null,
        goalId: data.goalId || null,
        destinationGoalId: data.destinationGoalId || null,
        memberId: data.memberId || null,
      })
      .where(
        and(
          eq(transactions.id, id),
          eq(transactions.userId, session.user.id)
        )
      );
    
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/income");
    revalidatePath("/dashboard/expenses");
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/savings");
    revalidatePath("/dashboard/budget");
    return { success: true };
  } catch (error) {
    console.error("Failed to update transaction:", error);
    return { error: "Failed to update transaction" };
  }
}

export async function getQuickExpenseContext() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) return null;

  const userId = session.user.id;

  const [expenseCategories, userGoals, userAccounts, userMembers, allSavingsRelated] = await Promise.all([
    db.select().from(categories).where(and(eq(categories.userId, userId), eq(categories.type, "EXPENSE"))).execute(),
    db.select().from(goals).where(eq(goals.userId, userId)).execute(),
    getAccounts(),
    getMembers(),
    db.select({
      type: transactions.type,
      amount: transactions.amount,
      accountId: transactions.accountId,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        sql`${transactions.type} IN ('SAVING', 'WITHDRAWAL') OR (${transactions.type} = 'EXPENSE' AND ${transactions.accountId} IS NULL)`
      )
    )
    .execute(),
  ]);

  const totalSavings = allSavingsRelated.reduce((acc, t) => {
    const amt = Number(t.amount);
    if (t.type === "SAVING") return acc + amt;
    return acc - amt;
  }, 0);

  return {
    categories: expenseCategories,
    goals: userGoals,
    accounts: userAccounts,
    members: userMembers,
    totalSavings,
  };
}
