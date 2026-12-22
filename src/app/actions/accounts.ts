"use server";

import { db } from "@/db";
import { accounts, transactions, categories, goals, members } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getCachedSession } from "@/lib/session";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq, and, sql, or, desc, asc, aliasedTable } from "drizzle-orm";

export async function addAccount(name: string, type: string, memberId: string, accountNumber?: string, cardDesign?: string | null) {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session?.user) return { error: "Unauthorized" };

  try {
    await db.insert(accounts).values({
      id: crypto.randomUUID(),
      name,
      type,
      accountNumber: accountNumber || null,
      cardDesign: cardDesign || null,
      userId: session.user.id,
      memberId: memberId,
      createdAt: new Date(),
    });
    
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Failed to add account:", error);
    return { error: "Failed to add account" };
  }
}

export async function updateAccount(id: string, name: string, type: string, accountNumber?: string, cardDesign?: string | null) {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session?.user) return { error: "Unauthorized" };

  try {
    const updateValues: {
      name: string;
      type: string;
      accountNumber: string | null;
      cardDesign?: string | null;
    } = {
      name,
      type,
      accountNumber: accountNumber || null,
    };
    if (cardDesign !== undefined) {
      updateValues.cardDesign = cardDesign;
    }

    await db.update(accounts)
      .set(updateValues)
      .where(
        and(
          eq(accounts.id, id),
          eq(accounts.userId, session.user.id)
        )
      );
    
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Failed to update account:", error);
    return { error: "Failed to update account" };
  }
}

export async function updateAccountCardDesign(id: string, cardDesign: string | null) {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session?.user) return { error: "Unauthorized" };

  try {
    await db.update(accounts)
      .set({ cardDesign: cardDesign || null })
      .where(
        and(
          eq(accounts.id, id),
          eq(accounts.userId, session.user.id)
        )
      );

    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Failed to update card design:", error);
    return { error: "Gagal menyimpan desain kartu" };
  }
}

export async function deleteAccount(id: string, destinationAccountId?: string, skipTransfer: boolean = false) {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session?.user) return { error: "Unauthorized" };

  try {
    // 1. Get the account and its current balance
    const userAccounts = await db.select().from(accounts)
      .where(and(eq(accounts.id, id), eq(accounts.userId, session.user.id)))
      .execute();
    
    const accountData = userAccounts[0];
    if (!accountData) return { error: "Rekening tidak ditemukan" };

    // Fetch all transactions for this account to calculate balance
    const accountTransactions = await db.select()
      .from(transactions)
      .where(
        or(
          eq(transactions.accountId, id),
          eq(transactions.destinationAccountId, id)
        )
      )
      .execute();

    let balance = 0;
    accountTransactions.forEach(t => {
      const amount = Number(t.amount);
      if (t.type === 'INCOME' && t.accountId === id) {
        balance += amount;
      } else if (t.type === 'EXPENSE' && t.accountId === id) {
        balance -= amount;
      } else if (t.type === 'DEBT_IN' && t.accountId === id) {
        balance += amount;
      } else if (t.type === 'DEBT_OUT' && t.accountId === id) {
        balance -= amount;
      } else if (t.type === 'TRANSFER') {
        if (t.destinationAccountId === id) {
          balance += amount;
        }
        if (t.accountId === id) {
          balance -= amount;
        }
      } else if (t.type === 'SAVING' && t.accountId === id) {
        balance -= amount;
      } else if (t.type === 'WITHDRAWAL' && t.destinationAccountId === id) {
        balance += amount;
      }
    });

    // 2. If balance > 0, handle balance transfer unless skipTransfer is true
    if (balance > 0) {
      if (skipTransfer) {
        // Find or create "Penyesuaian" category for EXPENSE
        const category = await db.select().from(categories).where(
          and(
            eq(categories.userId, session.user.id),
            eq(categories.type, "EXPENSE"),
            sql`lower(${categories.name}) = lower('Penyesuaian')`
          )
        ).execute();

        let categoryId: string;
        if (category.length === 0) {
          categoryId = crypto.randomUUID();
          await db.insert(categories).values({
            id: categoryId,
            name: "Penyesuaian",
            userId: session.user.id,
            type: "EXPENSE"
          });
        } else {
          categoryId = category[0].id;
        }

        // Create a formal EXPENSE transaction representing the "lost" money
        await db.insert(transactions).values({
          id: crypto.randomUUID(),
          amount: balance.toString(),
          description: `Penghapusan rekening (saldo dihapus) - ${accountData.name}`,
          date: new Date(),
          userId: session.user.id,
          type: 'EXPENSE',
          categoryId,
          accountId: id, 
          createdAt: new Date(),
        });
      } else {
        if (!destinationAccountId) {
          return { error: "Rekening memiliki saldo. Harap pilih rekening tujuan." };
        }

        // Record a TRANSFER to move the balance correctly
        // This ensures Total Income/Expense doesn't change, but individual account balances do
        await db.insert(transactions).values({
          id: crypto.randomUUID(),
          amount: balance.toString(),
          description: `Pindahan saldo dari ${accountData.name} (Penutupan Rekening)`,
          date: new Date(),
          userId: session.user.id,
          type: 'TRANSFER',
          accountId: id,
          destinationAccountId: destinationAccountId,
          createdAt: new Date(),
        });
      }
    }

    // 3. Delete the account (this will cascade delete all original transactions)
    await db.delete(accounts).where(
      and(
        eq(accounts.id, id),
        eq(accounts.userId, session.user.id)
      )
    );
    
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Failed to delete account:", error);
    return { error: "Failed to delete account" };
  }
}

export async function getAccounts(memberId?: string) {
  const session = await getCachedSession();

  if (!session?.user) return [];

  try {
    const conditions = [eq(accounts.userId, session.user.id)];
    if (memberId) {
      conditions.push(eq(accounts.memberId, memberId));
    }
    
    const [userAccounts, userTransactions] = await Promise.all([
      db.select().from(accounts).where(and(...conditions)).execute(),
      db.select({
        accountId: transactions.accountId,
        destinationAccountId: transactions.destinationAccountId,
        type: transactions.type,
        amount: transactions.amount,
      })
      .from(transactions)
      .where(eq(transactions.userId, session.user.id))
      .execute()
    ]);

    const balanceMap = new Map<string, number>();
    for (const t of userTransactions) {
      const amount = Number(t.amount) || 0;
      if (t.type === "INCOME" && t.accountId) {
        balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) + amount);
      } else if (t.type === "EXPENSE" && t.accountId) {
        balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) - amount);
      } else if (t.type === "DEBT_IN" && t.accountId) {
        balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) + amount);
      } else if (t.type === "DEBT_OUT" && t.accountId) {
        balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) - amount);
      } else if (t.type === "TRANSFER") {
        if (t.destinationAccountId) {
          balanceMap.set(t.destinationAccountId, (balanceMap.get(t.destinationAccountId) || 0) + amount);
        }
        if (t.accountId) {
          balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) - amount);
        }
      } else if (t.type === "SAVING" && t.accountId) {
        balanceMap.set(t.accountId, (balanceMap.get(t.accountId) || 0) - amount);
      } else if (t.type === "WITHDRAWAL" && t.destinationAccountId) {
        balanceMap.set(t.destinationAccountId, (balanceMap.get(t.destinationAccountId) || 0) + amount);
      }
    }

    return userAccounts.map((acc) => ({
      ...acc,
      balance: balanceMap.get(acc.id) || 0,
    }));
  } catch (error) {
    console.error("Failed to fetch accounts:", error);
    return [];
  }
}

export async function getTransferHistory(params?: { month?: number, year?: number, viewMode?: "monthly" | "yearly", page?: number, limit?: number }) {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session?.user) return { data: [], total: 0 };

  const { month, year, viewMode = "monthly", page = 1, limit = 10 } = params || {};
  const offset = (page - 1) * limit;

  try {
    const conditions = [
      eq(transactions.userId, session.user.id),
      eq(transactions.type, 'TRANSFER')
    ];

    if (viewMode === "monthly" && month !== undefined && year !== undefined) {
      const mStr = String(month).padStart(2, '0');
      const lastDay = new Date(year, month, 0).getDate();
      const startIso = `${year}-${mStr}-01`;
      const endIso = `${year}-${mStr}-${String(lastDay).padStart(2, '0')}`;
      conditions.push(sql`(${transactions.date})::date >= ${startIso}::date AND (${transactions.date})::date <= ${endIso}::date`);
    } else if (viewMode === "yearly" && year !== undefined) {
      const startIso = `${year}-01-01`;
      const endIso = `${year}-12-31`;
      conditions.push(sql`(${transactions.date})::date >= ${startIso}::date AND (${transactions.date})::date <= ${endIso}::date`);
    }

    const toAccount = aliasedTable(accounts, "to_acc");
    const fromMember = aliasedTable(members, "from_member");
    const toMember = aliasedTable(members, "to_member");

    const dataQuery = db.select({
      id: transactions.id,
      amount: transactions.amount,
      description: transactions.description,
      date: transactions.date,
      fromAccountName: sql<string>`COALESCE(${accounts.name}, '(Dihapus)')`,
      toAccountName: sql<string>`COALESCE(${toAccount.name}, '(Dihapus)')`,
      fromMemberName: fromMember.name,
      toMemberName: toMember.name,
      createdAt: transactions.createdAt,
    })
    .from(transactions)
    .leftJoin(accounts, eq(transactions.accountId, accounts.id))
    .leftJoin(toAccount, eq(transactions.destinationAccountId, toAccount.id))
    .leftJoin(fromMember, eq(accounts.memberId, fromMember.id))
    .leftJoin(toMember, eq(toAccount.memberId, toMember.id))
    .where(and(...conditions))
    .orderBy(desc(transactions.createdAt), desc(transactions.date))
    .limit(limit)
    .offset(offset);

    const countQuery = db.select({ count: sql`count(*)` })
      .from(transactions)
      .where(and(...conditions));

    const [data, countResult] = await Promise.all([
      dataQuery.execute(),
      countQuery.execute()
    ]);

    return {
      data,
      total: Number(countResult[0]?.count || 0)
    };
  } catch (error) {
    console.error("Failed to fetch transfer history:", error);
    return { data: [], total: 0 };
  }
}

export interface AccountMutationItem {
  id: string;
  date: string;
  createdAt: string;
  type: string;
  direction: "IN" | "OUT";
  amount: number;
  delta: number;
  balanceAfter: number;
  description: string | null;
  categoryName: string | null;
  counterpartAccountName: string | null;
  goalName: string | null;
  memberName: string | null;
}

function getAccountTransactionDelta(
  t: {
    type: string;
    amount: string | number;
    accountId: string | null;
    destinationAccountId: string | null;
  },
  targetAccountId: string
): { affects: boolean; delta: number; direction: "IN" | "OUT" } {
  const amount = Number(t.amount) || 0;
  if (t.type === "INCOME" && t.accountId === targetAccountId) {
    return { affects: true, delta: amount, direction: "IN" };
  }
  if (t.type === "EXPENSE" && t.accountId === targetAccountId) {
    return { affects: true, delta: -amount, direction: "OUT" };
  }
  if (t.type === "DEBT_IN" && t.accountId === targetAccountId) {
    return { affects: true, delta: amount, direction: "IN" };
  }
  if (t.type === "DEBT_OUT" && t.accountId === targetAccountId) {
    return { affects: true, delta: -amount, direction: "OUT" };
  }
  if (t.type === "TRANSFER") {
    const isIn = t.destinationAccountId === targetAccountId;
    const isOut = t.accountId === targetAccountId;
    if (isIn && !isOut) return { affects: true, delta: amount, direction: "IN" };
    if (isOut && !isIn) return { affects: true, delta: -amount, direction: "OUT" };
    if (isIn && isOut) return { affects: true, delta: 0, direction: "IN" };
  }
  if (t.type === "SAVING" && t.accountId === targetAccountId) {
    return { affects: true, delta: -amount, direction: "OUT" };
  }
  if (t.type === "WITHDRAWAL" && t.destinationAccountId === targetAccountId) {
    return { affects: true, delta: amount, direction: "IN" };
  }
  return { affects: false, delta: 0, direction: "OUT" };
}

export async function getAccountMutations(accountId: string): Promise<{
  success: boolean;
  error?: string;
  currentBalance: number;
  items: AccountMutationItem[];
}> {
  const session = await getCachedSession();
  if (!session?.user) {
    return { success: false, error: "Unauthorized", currentBalance: 0, items: [] };
  }

  try {
    const [acc] = await db
      .select()
      .from(accounts)
      .where(and(eq(accounts.id, accountId), eq(accounts.userId, session.user.id)))
      .limit(1)
      .execute();

    if (!acc) {
      return { success: false, error: "Rekening tidak ditemukan", currentBalance: 0, items: [] };
    }

    const fromAcc = aliasedTable(accounts, "mut_from_acc");
    const toAcc = aliasedTable(accounts, "mut_to_acc");

    const rows = await db
      .select({
        id: transactions.id,
        date: transactions.date,
        createdAt: transactions.createdAt,
        type: transactions.type,
        amount: transactions.amount,
        description: transactions.description,
        accountId: transactions.accountId,
        destinationAccountId: transactions.destinationAccountId,
        categoryName: categories.name,
        fromAccountName: fromAcc.name,
        toAccountName: toAcc.name,
        goalName: goals.name,
        memberName: members.name,
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .leftJoin(fromAcc, eq(transactions.accountId, fromAcc.id))
      .leftJoin(toAcc, eq(transactions.destinationAccountId, toAcc.id))
      .leftJoin(goals, eq(transactions.goalId, goals.id))
      .leftJoin(members, eq(transactions.memberId, members.id))
      .where(
        and(
          eq(transactions.userId, session.user.id),
          or(
            eq(transactions.accountId, accountId),
            eq(transactions.destinationAccountId, accountId)
          )
        )
      )
      .orderBy(asc(transactions.date), asc(transactions.createdAt))
      .execute();

    let runningBalance = 0;
    const chronological: AccountMutationItem[] = [];

    for (const row of rows) {
      const { affects, delta, direction } = getAccountTransactionDelta(row, accountId);
      if (!affects) continue;

      runningBalance += delta;

      let counterpartAccountName: string | null = null;
      if (row.type === "TRANSFER") {
        counterpartAccountName =
          direction === "IN"
            ? row.fromAccountName || "(Rekening dihapus)"
            : row.toAccountName || "(Rekening dihapus)";
      }

      chronological.push({
        id: row.id,
        date: row.date instanceof Date ? row.date.toISOString() : String(row.date),
        createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
        type: row.type,
        direction,
        amount: Number(row.amount) || 0,
        delta,
        balanceAfter: runningBalance,
        description: row.description,
        categoryName: row.categoryName,
        counterpartAccountName,
        goalName: row.goalName,
        memberName: row.memberName,
      });
    }

    // Return newest first (date DESC, createdAt DESC)
    chronological.reverse();

    return {
      success: true,
      currentBalance: runningBalance,
      items: chronological,
    };
  } catch (error) {
    console.error("Failed to fetch account mutations:", error);
    return {
      success: false,
      error: "Gagal memuat mutasi rekening",
      currentBalance: 0,
      items: [],
    };
  }
}

export async function adjustAccountBalance(input: {
  accountId: string;
  actualBalance: number;
  date?: string;
  note?: string;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) return { error: "Unauthorized" };

  const { accountId, actualBalance, date, note } = input;
  if (!accountId || !Number.isFinite(actualBalance) || actualBalance < 0) {
    return { error: "Nominal saldo sebenarnya tidak valid" };
  }

  try {
    const [acc] = await db
      .select()
      .from(accounts)
      .where(and(eq(accounts.id, accountId), eq(accounts.userId, session.user.id)))
      .limit(1)
      .execute();

    if (!acc) return { error: "Rekening tidak ditemukan" };

    const accountTransactions = await db
      .select({
        type: transactions.type,
        amount: transactions.amount,
        accountId: transactions.accountId,
        destinationAccountId: transactions.destinationAccountId,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, session.user.id),
          or(
            eq(transactions.accountId, accountId),
            eq(transactions.destinationAccountId, accountId)
          )
        )
      )
      .execute();

    let currentBalance = 0;
    for (const t of accountTransactions) {
      const { affects, delta } = getAccountTransactionDelta(t, accountId);
      if (affects) currentBalance += delta;
    }

    const diff = Math.round((actualBalance - currentBalance) * 100) / 100;
    if (diff === 0) {
      return { error: "Saldo sudah sesuai dengan catatan saat ini" };
    }

    const txType: "INCOME" | "EXPENSE" = diff > 0 ? "INCOME" : "EXPENSE";
    const absAmount = Math.abs(diff);

    // Find or create "Penyesuaian" category for INCOME or EXPENSE
    const existingCats = await db
      .select()
      .from(categories)
      .where(
        and(
          eq(categories.userId, session.user.id),
          eq(categories.type, txType),
          sql`lower(${categories.name}) = lower('Penyesuaian')`
        )
      )
      .limit(1)
      .execute();

    let categoryId: string;
    if (existingCats.length === 0) {
      categoryId = crypto.randomUUID();
      await db.insert(categories).values({
        id: categoryId,
        name: "Penyesuaian",
        userId: session.user.id,
        type: txType,
      });
    } else {
      categoryId = existingCats[0].id;
    }

    const cleanNote = note?.trim();
    const description = cleanNote
      ? `Penyesuaian saldo: ${cleanNote}`
      : `Penyesuaian saldo (${acc.name})`;

    const txDate = date
      ? date.includes("T")
        ? new Date(date)
        : new Date(`${date}T12:00:00`)
      : new Date();

    await db.insert(transactions).values({
      id: crypto.randomUUID(),
      amount: absAmount.toString(),
      description,
      date: txDate,
      userId: session.user.id,
      memberId: acc.memberId || null,
      type: txType,
      categoryId,
      accountId: acc.id,
      createdAt: new Date(),
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/income");
    revalidatePath("/dashboard/expenses");
    revalidatePath("/dashboard/reports");
    revalidatePath("/dashboard/budget");

    return {
      success: true,
      diff,
      txType,
      newBalance: actualBalance,
    };
  } catch (error) {
    console.error("Failed to adjust account balance:", error);
    return { error: "Gagal menyesuaikan saldo rekening" };
  }
}
