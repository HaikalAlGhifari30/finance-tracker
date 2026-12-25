"use server";

import { db } from "@/db";
import { transactions } from "@/db/schema";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq, and } from "drizzle-orm";
import { fetchQuickExpenseContextForUser } from "@/lib/quick-expense";
import { recordAuditLog } from "@/lib/audit-log";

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

    const txId = crypto.randomUUID();
    await db.insert(transactions).values({
      id: txId,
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

    await recordAuditLog({
      userId: session.user.id,
      actorName: session.user.name,
      action: "CREATE",
      entityType: "TRANSACTION",
      entityId: txId,
      summary: `Tambah ${data.type} Rp ${data.amount.toLocaleString("id-ID")}${finalDescription ? ` (${finalDescription})` : ""}`,
      metadata: {
        type: data.type,
        amount: data.amount,
        description: finalDescription,
        date: data.date,
      },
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
    const [existingTx] = await db
      .select({
        type: transactions.type,
        amount: transactions.amount,
        description: transactions.description,
      })
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.userId, session.user.id)))
      .limit(1);

    await db.delete(transactions).where(
      and(
        eq(transactions.id, id),
        eq(transactions.userId, session.user.id)
      )
    );

    if (existingTx) {
      await recordAuditLog({
        userId: session.user.id,
        actorName: session.user.name,
        action: "DELETE",
        entityType: "TRANSACTION",
        entityId: id,
        summary: `Hapus ${existingTx.type} Rp ${Number(existingTx.amount).toLocaleString("id-ID")}${existingTx.description ? ` (${existingTx.description})` : ""}`,
        metadata: {
          type: existingTx.type,
          amount: Number(existingTx.amount),
          description: existingTx.description,
        },
      });
    }
    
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

    await recordAuditLog({
      userId: session.user.id,
      actorName: session.user.name,
      action: "UPDATE",
      entityType: "TRANSACTION",
      entityId: id,
      summary: `Ubah ${data.type} Rp ${data.amount.toLocaleString("id-ID")}${data.description ? ` (${data.description})` : ""}`,
      metadata: {
        type: data.type,
        amount: data.amount,
        description: data.description || null,
        date: data.date,
      },
    });
    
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

  return fetchQuickExpenseContextForUser(session.user.id);
}
