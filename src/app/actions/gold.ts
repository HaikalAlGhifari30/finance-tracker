"use server";

import { db } from "@/db";
import { goldAssets, members, accounts, goals, transactions, categories } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getCachedSession } from "@/lib/session";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq, and, desc, sql } from "drizzle-orm";
import { recordAuditLog } from "@/lib/audit-log";

export type GoldFundingSource = "ACCOUNT" | "SAVINGS" | "NONE";

export interface GoldGoalOption {
  id: string;
  name: string;
  targetAmount: number;
  balance: number;
}

export interface GoldAccountOption {
  id: string;
  name: string;
  type: string;
  memberId: string | null;
  balance: number;
}

export interface GoldFundingContext {
  accounts: GoldAccountOption[];
  goals: GoldGoalOption[];
  totalSavingsPool: number;
  unallocatedSavings: number;
}

function parseGoldDate(raw: string): Date {
  if (!raw) return new Date();
  return raw.includes("T") ? new Date(raw) : new Date(`${raw}T12:00:00`);
}

function revalidateGoldRelatedPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/gold");
  revalidatePath("/dashboard/accounts");
  revalidatePath("/dashboard/savings");
  revalidatePath("/dashboard/expenses");
  revalidatePath("/dashboard/income");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard/budget");
}

async function computeFundingContextForUser(
  userId: string,
  excludeTransactionId?: string | null
): Promise<GoldFundingContext> {
  const [userAccounts, userGoals, userTransactions] = await Promise.all([
    db.select().from(accounts).where(eq(accounts.userId, userId)).execute(),
    db.select().from(goals).where(eq(goals.userId, userId)).execute(),
    db
      .select({
        id: transactions.id,
        amount: transactions.amount,
        type: transactions.type,
        accountId: transactions.accountId,
        destinationAccountId: transactions.destinationAccountId,
        goalId: transactions.goalId,
        destinationGoalId: transactions.destinationGoalId,
      })
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .execute(),
  ]);

  const effectiveTx = excludeTransactionId
    ? userTransactions.filter((t) => t.id !== excludeTransactionId)
    : userTransactions;

  const accountBalanceMap = new Map<string, number>();
  let totalSavingsPool = 0;

  for (const t of effectiveTx) {
    const amount = Number(t.amount) || 0;

    if (t.type === "INCOME" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) + amount);
    } else if (t.type === "EXPENSE" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) - amount);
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
    } else if (t.type === "SAVING" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) - amount);
    } else if (t.type === "WITHDRAWAL" && t.destinationAccountId) {
      accountBalanceMap.set(
        t.destinationAccountId,
        (accountBalanceMap.get(t.destinationAccountId) || 0) + amount
      );
    }

    if (t.type === "SAVING") totalSavingsPool += amount;
    else if (t.type === "WITHDRAWAL") totalSavingsPool -= amount;
    else if (t.type === "EXPENSE" && !t.accountId) totalSavingsPool -= amount;
  }

  const mappedGoals: GoldGoalOption[] = userGoals.map((goal) => {
    const goalBalance = effectiveTx
      .filter((t) => t.goalId === goal.id || t.destinationGoalId === goal.id)
      .reduce((sum, t) => {
        const amount = Number(t.amount) || 0;
        if (t.destinationGoalId === goal.id) return sum + amount;
        if (t.goalId === goal.id) {
          if (t.type === "SAVING") return sum + amount;
          if (t.type === "WITHDRAWAL") return sum - amount;
          if (t.type === "EXPENSE" && !t.accountId) return sum - amount;
          if (t.type === "ALLOCATION") {
            if (t.destinationGoalId) return sum - amount;
            return sum + amount;
          }
        }
        return sum;
      }, 0);

    return {
      id: goal.id,
      name: goal.name,
      targetAmount: Number(goal.targetAmount) || 0,
      balance: goalBalance,
    };
  });

  const totalAllocated = mappedGoals.reduce((sum, g) => sum + g.balance, 0);
  const unallocatedSavings = totalSavingsPool - totalAllocated;

  const mappedAccounts: GoldAccountOption[] = userAccounts.map((acc) => ({
    id: acc.id,
    name: acc.name,
    type: acc.type,
    memberId: acc.memberId,
    balance: accountBalanceMap.get(acc.id) || 0,
  }));

  return {
    accounts: mappedAccounts,
    goals: mappedGoals,
    totalSavingsPool,
    unallocatedSavings,
  };
}

export async function getGoldFundingContext(): Promise<GoldFundingContext> {
  const session = await getCachedSession();
  if (!session?.user) {
    return { accounts: [], goals: [], totalSavingsPool: 0, unallocatedSavings: 0 };
  }
  try {
    return await computeFundingContextForUser(session.user.id);
  } catch (error) {
    console.error("Failed to fetch gold funding context:", error);
    return { accounts: [], goals: [], totalSavingsPool: 0, unallocatedSavings: 0 };
  }
}

async function getOrCreateGoldCategory(
  userId: string,
  txType: "EXPENSE" | "INCOME"
): Promise<string> {
  const categoryName = txType === "EXPENSE" ? "Pembelian Emas" : "Penjualan Emas";
  const existing = await db
    .select()
    .from(categories)
    .where(
      and(
        eq(categories.userId, userId),
        eq(categories.type, txType),
        sql`lower(${categories.name}) = lower(${categoryName})`
      )
    )
    .limit(1)
    .execute();

  if (existing.length > 0) return existing[0].id;

  const newId = crypto.randomUUID();
  await db.insert(categories).values({
    id: newId,
    name: categoryName,
    userId,
    type: txType,
  });
  return newId;
}

export async function getGoldAssets(filterMemberId?: string) {
  const session = await getCachedSession();

  if (!session?.user) return [];

  try {
    const conditions = [eq(goldAssets.userId, session.user.id)];
    if (filterMemberId && filterMemberId !== "all") {
      conditions.push(eq(goldAssets.memberId, filterMemberId));
    }

    const items = await db
      .select({
        id: goldAssets.id,
        userId: goldAssets.userId,
        memberId: goldAssets.memberId,
        memberName: members.name,
        type: goldAssets.type,
        brand: goldAssets.brand,
        productName: goldAssets.productName,
        jewelryType: goldAssets.jewelryType,
        purity: goldAssets.purity,
        weight: goldAssets.weight,
        purchasePrice: goldAssets.purchasePrice,
        purchaseDate: goldAssets.purchaseDate,
        fundingSource: goldAssets.fundingSource,
        accountId: goldAssets.accountId,
        accountName: accounts.name,
        goalId: goldAssets.goalId,
        goalName: goals.name,
        purchaseTransactionId: goldAssets.purchaseTransactionId,
        saleTransactionId: goldAssets.saleTransactionId,
        status: goldAssets.status,
        salePrice: goldAssets.salePrice,
        saleDate: goldAssets.saleDate,
        note: goldAssets.note,
        createdAt: goldAssets.createdAt,
        updatedAt: goldAssets.updatedAt,
      })
      .from(goldAssets)
      .leftJoin(members, eq(goldAssets.memberId, members.id))
      .leftJoin(accounts, eq(goldAssets.accountId, accounts.id))
      .leftJoin(goals, eq(goldAssets.goalId, goals.id))
      .where(and(...conditions))
      .orderBy(desc(goldAssets.createdAt))
      .execute();

    return items.map((item) => ({
      ...item,
      fundingSource: (item.fundingSource as GoldFundingSource | null) || "NONE",
      weight: Number(item.weight),
      purchasePrice: Number(item.purchasePrice),
      salePrice: item.salePrice ? Number(item.salePrice) : null,
      purchaseDate: item.purchaseDate
        ? item.purchaseDate.toISOString()
        : new Date().toISOString(),
      saleDate: item.saleDate ? item.saleDate.toISOString() : null,
    }));
  } catch (error) {
    console.error("Failed to get gold assets:", error);
    return [];
  }
}

export async function createGoldAsset(data: {
  memberId: string;
  type: string; // LOGAM_MULIA | PERHIASAN
  brand?: string;
  productName?: string;
  jewelryType?: string;
  purity?: string;
  weight: number;
  purchasePrice: number;
  purchaseDate: string;
  note?: string;
  fundingSource?: GoldFundingSource;
  accountId?: string;
  goalId?: string;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) return { error: "Unauthorized" };

  try {
    const fundingSource: GoldFundingSource = data.fundingSource || "NONE";
    const txDate = parseGoldDate(data.purchaseDate);
    const now = new Date();
    const label =
      data.productName ||
      (data.type === "LOGAM_MULIA"
        ? `${data.brand || "Antam"} ${data.weight}g`
        : `${data.jewelryType || "Perhiasan"} Emas ${data.weight}g`);

    let linkedTransactionId: string | null = null;
    let resolvedAccountId: string | null = null;
    let resolvedGoalId: string | null = null;

    if (fundingSource === "ACCOUNT" || fundingSource === "SAVINGS") {
      const ctx = await computeFundingContextForUser(session.user.id);

      if (fundingSource === "ACCOUNT") {
        if (!data.accountId) {
          return { error: "Silakan pilih rekening sumber dana pembelian emas." };
        }
        const targetAccount = ctx.accounts.find((a) => a.id === data.accountId);
        if (!targetAccount) {
          return { error: "Rekening yang dipilih tidak ditemukan." };
        }
        if (targetAccount.balance < data.purchasePrice) {
          return {
            error: `Saldo ${targetAccount.name} tidak mencukupi (Tersedia: Rp ${targetAccount.balance.toLocaleString("id-ID")}).`,
          };
        }
        resolvedAccountId = targetAccount.id;
      } else {
        if (data.goalId) {
          const targetGoal = ctx.goals.find((g) => g.id === data.goalId);
          if (!targetGoal) {
            return { error: "Target tabungan yang dipilih tidak ditemukan." };
          }
          if (targetGoal.balance < data.purchasePrice) {
            return {
              error: `Saldo tabungan "${targetGoal.name}" tidak mencukupi (Tersedia: Rp ${targetGoal.balance.toLocaleString("id-ID")}).`,
            };
          }
          resolvedGoalId = targetGoal.id;
        } else {
          if (ctx.unallocatedSavings < data.purchasePrice) {
            return {
              error: `Dana Tabungan Belum Dialokasikan tidak mencukupi (Tersedia: Rp ${Math.max(0, ctx.unallocatedSavings).toLocaleString("id-ID")}). Pilih salah satu goal tabungan yang memiliki saldo.`,
            };
          }
          resolvedGoalId = null;
        }
      }

      const categoryId = await getOrCreateGoldCategory(session.user.id, "EXPENSE");
      linkedTransactionId = crypto.randomUUID();
      await db.insert(transactions).values({
        id: linkedTransactionId,
        amount: data.purchasePrice.toString(),
        description: `Beli Emas: ${label} (${data.weight}g)`,
        date: txDate,
        userId: session.user.id,
        memberId: data.memberId || null,
        type: "EXPENSE",
        categoryId,
        accountId: resolvedAccountId,
        destinationAccountId: null,
        goalId: resolvedGoalId,
        destinationGoalId: null,
        createdAt: now,
      });
    }

    const goldId = crypto.randomUUID();
    await db.insert(goldAssets).values({
      id: goldId,
      userId: session.user.id,
      memberId: data.memberId,
      type: data.type,
      brand: data.brand || null,
      productName: data.productName || null,
      jewelryType: data.jewelryType || null,
      purity: data.purity || null,
      weight: data.weight.toString(),
      purchasePrice: data.purchasePrice.toString(),
      purchaseDate: txDate,
      fundingSource,
      accountId: resolvedAccountId,
      goalId: resolvedGoalId,
      purchaseTransactionId: linkedTransactionId,
      saleTransactionId: null,
      status: "OWNED",
      salePrice: null,
      saleDate: null,
      note: data.note || null,
      createdAt: now,
      updatedAt: now,
    });

    await recordAuditLog({
      userId: session.user.id,
      actorName: session.user.name,
      action: "CREATE",
      entityType: "GOLD",
      entityId: goldId,
      summary: `Tambah aset emas ${data.productName || data.brand || data.jewelryType || data.type} (${data.weight}g) - Rp ${data.purchasePrice.toLocaleString("id-ID")}`,
      metadata: {
        type: data.type,
        weight: data.weight,
        purchasePrice: data.purchasePrice,
        fundingSource,
      },
    });

    revalidateGoldRelatedPaths();
    return { success: true };
  } catch (error) {
    console.error("Failed to create gold asset:", error);
    return { error: "Gagal menambahkan aset emas" };
  }
}

export async function updateGoldAsset(
  id: string,
  data: {
    memberId: string;
    type: string;
    brand?: string;
    productName?: string;
    jewelryType?: string;
    purity?: string;
    weight: number;
    purchasePrice: number;
    purchaseDate: string;
    note?: string;
    fundingSource?: GoldFundingSource;
    accountId?: string;
    goalId?: string;
  }
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) return { error: "Unauthorized" };

  try {
    const [existing] = await db
      .select()
      .from(goldAssets)
      .where(and(eq(goldAssets.id, id), eq(goldAssets.userId, session.user.id)))
      .limit(1)
      .execute();

    if (!existing) return { error: "Aset emas tidak ditemukan" };

    const txDate = parseGoldDate(data.purchaseDate);
    const label =
      data.productName ||
      (data.type === "LOGAM_MULIA"
        ? `${data.brand || "Antam"} ${data.weight}g`
        : `${data.jewelryType || "Perhiasan"} Emas ${data.weight}g`);

    const nextFundingSource: GoldFundingSource =
      data.fundingSource ?? ((existing.fundingSource as GoldFundingSource | null) || "NONE");

    let nextPurchaseTxId: string | null = existing.purchaseTransactionId || null;
    let nextAccountId: string | null = null;
    let nextGoalId: string | null = null;

    if (nextFundingSource === "NONE") {
      if (existing.purchaseTransactionId) {
        await db
          .delete(transactions)
          .where(
            and(
              eq(transactions.id, existing.purchaseTransactionId),
              eq(transactions.userId, session.user.id)
            )
          );
      }
      nextPurchaseTxId = null;
      nextAccountId = null;
      nextGoalId = null;
    } else {
      // Compute available balances excluding this gold asset's old purchase transaction
      const ctx = await computeFundingContextForUser(
        session.user.id,
        existing.purchaseTransactionId
      );

      if (nextFundingSource === "ACCOUNT") {
        const targetAccId = data.accountId || existing.accountId;
        if (!targetAccId) {
          return { error: "Silakan pilih rekening sumber dana pembelian emas." };
        }
        const targetAcc = ctx.accounts.find((a) => a.id === targetAccId);
        if (!targetAcc) {
          return { error: "Rekening yang dipilih tidak ditemukan." };
        }
        if (targetAcc.balance < data.purchasePrice) {
          return {
            error: `Saldo ${targetAcc.name} tidak mencukupi (Tersedia: Rp ${targetAcc.balance.toLocaleString("id-ID")}).`,
          };
        }
        nextAccountId = targetAcc.id;
        nextGoalId = null;
      } else {
        const targetGoalId = data.goalId !== undefined ? data.goalId || null : existing.goalId;
        if (targetGoalId) {
          const targetGoal = ctx.goals.find((g) => g.id === targetGoalId);
          if (!targetGoal) {
            return { error: "Target tabungan yang dipilih tidak ditemukan." };
          }
          if (targetGoal.balance < data.purchasePrice) {
            return {
              error: `Saldo tabungan "${targetGoal.name}" tidak mencukupi (Tersedia: Rp ${targetGoal.balance.toLocaleString("id-ID")}).`,
            };
          }
          nextGoalId = targetGoal.id;
        } else {
          if (ctx.unallocatedSavings < data.purchasePrice) {
            return {
              error: `Dana Tabungan Belum Dialokasikan tidak mencukupi (Tersedia: Rp ${Math.max(0, ctx.unallocatedSavings).toLocaleString("id-ID")}). Pilih salah satu goal tabungan yang memiliki saldo.`,
            };
          }
          nextGoalId = null;
        }
        nextAccountId = null;
      }

      const categoryId = await getOrCreateGoldCategory(session.user.id, "EXPENSE");

      if (existing.purchaseTransactionId) {
        await db
          .update(transactions)
          .set({
            amount: data.purchasePrice.toString(),
            description: `Beli Emas: ${label} (${data.weight}g)`,
            date: txDate,
            memberId: data.memberId || null,
            categoryId,
            accountId: nextAccountId,
            goalId: nextGoalId,
          })
          .where(
            and(
              eq(transactions.id, existing.purchaseTransactionId),
              eq(transactions.userId, session.user.id)
            )
          );
        nextPurchaseTxId = existing.purchaseTransactionId;
      } else {
        nextPurchaseTxId = crypto.randomUUID();
        await db.insert(transactions).values({
          id: nextPurchaseTxId,
          amount: data.purchasePrice.toString(),
          description: `Beli Emas: ${label} (${data.weight}g)`,
          date: txDate,
          userId: session.user.id,
          memberId: data.memberId || null,
          type: "EXPENSE",
          categoryId,
          accountId: nextAccountId,
          destinationAccountId: null,
          goalId: nextGoalId,
          destinationGoalId: null,
          createdAt: new Date(),
        });
      }
    }

    await db
      .update(goldAssets)
      .set({
        memberId: data.memberId,
        type: data.type,
        brand: data.brand || null,
        productName: data.productName || null,
        jewelryType: data.jewelryType || null,
        purity: data.purity || null,
        weight: data.weight.toString(),
        purchasePrice: data.purchasePrice.toString(),
        purchaseDate: txDate,
        fundingSource: nextFundingSource,
        accountId: nextAccountId,
        goalId: nextGoalId,
        purchaseTransactionId: nextPurchaseTxId,
        note: data.note || null,
        updatedAt: new Date(),
      })
      .where(and(eq(goldAssets.id, id), eq(goldAssets.userId, session.user.id)));

    await recordAuditLog({
      userId: session.user.id,
      actorName: session.user.name,
      action: "UPDATE",
      entityType: "GOLD",
      entityId: id,
      summary: `Ubah aset emas ${data.productName || data.brand || data.jewelryType || data.type} (${data.weight}g)`,
      metadata: {
        type: data.type,
        weight: data.weight,
        purchasePrice: data.purchasePrice,
      },
    });

    revalidateGoldRelatedPaths();
    return { success: true };
  } catch (error) {
    console.error("Failed to update gold asset:", error);
    return { error: "Gagal memperbarui aset emas" };
  }
}

export async function sellGoldAsset(
  id: string,
  data: {
    salePrice: number;
    saleDate: string;
    note?: string;
    destinationType?: GoldFundingSource;
    destinationAccountId?: string;
    destinationGoalId?: string;
  }
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) return { error: "Unauthorized" };

  try {
    const [existing] = await db
      .select()
      .from(goldAssets)
      .where(and(eq(goldAssets.id, id), eq(goldAssets.userId, session.user.id)))
      .limit(1)
      .execute();

    if (!existing) return { error: "Aset emas tidak ditemukan" };

    const saleDate = parseGoldDate(data.saleDate);
    const destinationType: GoldFundingSource = data.destinationType || "NONE";
    const label =
      existing.productName ||
      (existing.type === "LOGAM_MULIA"
        ? `${existing.brand || "Antam"} ${Number(existing.weight)}g`
        : `${existing.jewelryType || "Perhiasan"} Emas ${Number(existing.weight)}g`);

    let saleTransactionId: string | null = null;

    if (destinationType === "ACCOUNT") {
      if (!data.destinationAccountId) {
        return { error: "Silakan pilih rekening tujuan hasil penjualan emas." };
      }
      const [acc] = await db
        .select()
        .from(accounts)
        .where(
          and(
            eq(accounts.id, data.destinationAccountId),
            eq(accounts.userId, session.user.id)
          )
        )
        .limit(1)
        .execute();

      if (!acc) return { error: "Rekening tujuan tidak ditemukan." };

      const categoryId = await getOrCreateGoldCategory(session.user.id, "INCOME");
      saleTransactionId = crypto.randomUUID();
      await db.insert(transactions).values({
        id: saleTransactionId,
        amount: data.salePrice.toString(),
        description: `Jual Emas: ${label}`,
        date: saleDate,
        userId: session.user.id,
        memberId: existing.memberId || null,
        type: "INCOME",
        categoryId,
        accountId: acc.id,
        destinationAccountId: null,
        goalId: null,
        destinationGoalId: null,
        createdAt: new Date(),
      });
    } else if (destinationType === "SAVINGS") {
      let targetGoalId: string | null = null;
      if (data.destinationGoalId) {
        const [goal] = await db
          .select()
          .from(goals)
          .where(
            and(
              eq(goals.id, data.destinationGoalId),
              eq(goals.userId, session.user.id)
            )
          )
          .limit(1)
          .execute();
        if (!goal) return { error: "Target tabungan tujuan tidak ditemukan." };
        targetGoalId = goal.id;
      }

      saleTransactionId = crypto.randomUUID();
      await db.insert(transactions).values({
        id: saleTransactionId,
        amount: data.salePrice.toString(),
        description: `Jual Emas: ${label}`,
        date: saleDate,
        userId: session.user.id,
        memberId: existing.memberId || null,
        type: "SAVING",
        categoryId: null,
        accountId: null,
        destinationAccountId: null,
        goalId: targetGoalId,
        destinationGoalId: null,
        createdAt: new Date(),
      });
    }

    await db
      .update(goldAssets)
      .set({
        status: "SOLD",
        salePrice: data.salePrice.toString(),
        saleDate,
        saleTransactionId,
        note: data.note || existing.note || null,
        updatedAt: new Date(),
      })
      .where(and(eq(goldAssets.id, id), eq(goldAssets.userId, session.user.id)));

    await recordAuditLog({
      userId: session.user.id,
      actorName: session.user.name,
      action: "UPDATE",
      entityType: "GOLD",
      entityId: id,
      summary: `Jual aset emas ${existing.productName || existing.brand || existing.jewelryType || existing.type} (${existing.weight}g) - Rp ${data.salePrice.toLocaleString("id-ID")}`,
      metadata: {
        salePrice: data.salePrice,
        weight: Number(existing.weight),
      },
    });

    revalidateGoldRelatedPaths();
    return { success: true };
  } catch (error) {
    console.error("Failed to sell gold asset:", error);
    return { error: "Gagal mencatat penjualan emas" };
  }
}

export async function deleteGoldAsset(id: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) return { error: "Unauthorized" };

  try {
    const [existing] = await db
      .select()
      .from(goldAssets)
      .where(and(eq(goldAssets.id, id), eq(goldAssets.userId, session.user.id)))
      .limit(1)
      .execute();

    if (!existing) return { error: "Aset emas tidak ditemukan" };

    await db
      .delete(goldAssets)
      .where(and(eq(goldAssets.id, id), eq(goldAssets.userId, session.user.id)));

    // Revert linked funding / sale transactions so account & savings balances stay accurate
    if (existing.purchaseTransactionId) {
      await db
        .delete(transactions)
        .where(
          and(
            eq(transactions.id, existing.purchaseTransactionId),
            eq(transactions.userId, session.user.id)
          )
        );
    }

    if (existing.saleTransactionId) {
      await db
        .delete(transactions)
        .where(
          and(
            eq(transactions.id, existing.saleTransactionId),
            eq(transactions.userId, session.user.id)
          )
        );
    }

    await recordAuditLog({
      userId: session.user.id,
      actorName: session.user.name,
      action: "DELETE",
      entityType: "GOLD",
      entityId: id,
      summary: `Hapus aset emas ${existing.productName || existing.brand || existing.jewelryType || existing.type} (${existing.weight}g)`,
      metadata: {
        weight: Number(existing.weight),
        purchasePrice: Number(existing.purchasePrice),
      },
    });

    revalidateGoldRelatedPaths();
    return { success: true };
  } catch (error) {
    console.error("Failed to delete gold asset:", error);
    return { error: "Gagal menghapus aset emas" };
  }
}
