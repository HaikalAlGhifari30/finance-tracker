"use server";

import { db } from "@/db";
import {
  debts,
  debtPayments,
  accounts,
  members,
  transactions,
} from "@/db/schema";
import { getCachedSession } from "@/lib/session";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { v4 as uuidv4 } from "uuid";
import { recordAuditLog } from "@/lib/audit-log";

export type DebtType = "RECEIVABLE" | "PAYABLE";
export type DebtStatus = "PAID" | "OVERDUE" | "PARTIAL" | "ACTIVE";

export interface DebtPaymentItem {
  id: string;
  amount: number;
  accountId: string | null;
  accountName: string | null;
  paidAt: string;
  note: string | null;
}

export interface DebtItem {
  id: string;
  userId: string;
  memberId: string | null;
  memberName: string | null;
  type: DebtType;
  personName: string;
  amount: number;
  paidAmount: number;
  remainingAmount: number;
  dueDate: string | null;
  note: string | null;
  status: DebtStatus;
  hasInitialTx: boolean;
  payments: DebtPaymentItem[];
}

export interface DebtsOverviewData {
  items: DebtItem[];
  summary: {
    totalReceivableRemaining: number;
    totalPayableRemaining: number;
    netPosition: number;
    receivableActiveCount: number;
    payableActiveCount: number;
  };
}

function revalidateDebtPaths() {
  revalidatePath("/dashboard/debts");
  revalidatePath("/dashboard/accounts");
  revalidatePath("/dashboard");
}

async function getAccountBalanceForUser(userId: string, accountId: string): Promise<number> {
  const rows = await db
    .select({
      type: transactions.type,
      amount: transactions.amount,
      accountId: transactions.accountId,
      destinationAccountId: transactions.destinationAccountId,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        or(
          eq(transactions.accountId, accountId),
          eq(transactions.destinationAccountId, accountId)
        )
      )
    )
    .execute();

  let balance = 0;
  for (const t of rows) {
    const amt = Number(t.amount) || 0;
    if (t.type === "INCOME" && t.accountId === accountId) balance += amt;
    else if (t.type === "EXPENSE" && t.accountId === accountId) balance -= amt;
    else if (t.type === "DEBT_IN" && t.accountId === accountId) balance += amt;
    else if (t.type === "DEBT_OUT" && t.accountId === accountId) balance -= amt;
    else if (t.type === "TRANSFER") {
      if (t.destinationAccountId === accountId) balance += amt;
      if (t.accountId === accountId) balance -= amt;
    } else if (t.type === "SAVING" && t.accountId === accountId) balance -= amt;
    else if (t.type === "WITHDRAWAL" && t.destinationAccountId === accountId) balance += amt;
  }
  return balance;
}

export async function fetchDebtsOverviewForUser(
  userId: string,
  memberId?: string
): Promise<DebtsOverviewData> {
  const normalizedMemberId = memberId && memberId !== "all" ? memberId : undefined;

  const [debtRows, paymentRows] = await Promise.all([
    db
      .select({
        id: debts.id,
        userId: debts.userId,
        memberId: debts.memberId,
        memberName: members.name,
        type: debts.type,
        personName: debts.personName,
        amount: debts.amount,
        dueDate: debts.dueDate,
        note: debts.note,
        initialTransactionId: debts.initialTransactionId,
        createdAt: debts.createdAt,
      })
      .from(debts)
      .leftJoin(members, eq(debts.memberId, members.id))
      .where(
        and(
          eq(debts.userId, userId),
          normalizedMemberId ? eq(debts.memberId, normalizedMemberId) : undefined
        )
      )
      .orderBy(desc(debts.createdAt))
      .execute(),
    db
      .select({
        id: debtPayments.id,
        debtId: debtPayments.debtId,
        amount: debtPayments.amount,
        accountId: debtPayments.accountId,
        accountName: accounts.name,
        paidAt: debtPayments.paidAt,
        note: debtPayments.note,
      })
      .from(debtPayments)
      .leftJoin(accounts, eq(debtPayments.accountId, accounts.id))
      .where(eq(debtPayments.userId, userId))
      .orderBy(desc(debtPayments.paidAt))
      .execute(),
  ]);

  const paymentsByDebtId = new Map<string, DebtPaymentItem[]>();
  for (const p of paymentRows) {
    const list = paymentsByDebtId.get(p.debtId) || [];
    list.push({
      id: p.id,
      amount: Number(p.amount) || 0,
      accountId: p.accountId,
      accountName: p.accountName,
      paidAt: p.paidAt.toISOString(),
      note: p.note,
    });
    paymentsByDebtId.set(p.debtId, list);
  }

  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

  let totalReceivableRemaining = 0;
  let totalPayableRemaining = 0;
  let receivableActiveCount = 0;
  let payableActiveCount = 0;

  const items: DebtItem[] = debtRows.map((row) => {
    const amount = Number(row.amount) || 0;
    const payments = paymentsByDebtId.get(row.id) || [];
    const paidAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const remainingAmount = Math.max(0, amount - paidAmount);
    const debtType: DebtType = row.type === "PAYABLE" ? "PAYABLE" : "RECEIVABLE";

    let status: DebtStatus = "ACTIVE";
    if (remainingAmount <= 0) {
      status = "PAID";
    } else if (row.dueDate) {
      const d = new Date(row.dueDate);
      const dueUtc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
      if (dueUtc < todayUtc) {
        status = "OVERDUE";
      } else if (paidAmount > 0) {
        status = "PARTIAL";
      }
    } else if (paidAmount > 0) {
      status = "PARTIAL";
    }

    if (remainingAmount > 0) {
      if (debtType === "RECEIVABLE") {
        totalReceivableRemaining += remainingAmount;
        receivableActiveCount += 1;
      } else {
        totalPayableRemaining += remainingAmount;
        payableActiveCount += 1;
      }
    }

    return {
      id: row.id,
      userId: row.userId,
      memberId: row.memberId,
      memberName: row.memberName,
      type: debtType,
      personName: row.personName,
      amount,
      paidAmount,
      remainingAmount,
      dueDate: row.dueDate ? row.dueDate.toISOString() : null,
      note: row.note,
      status,
      hasInitialTx: Boolean(row.initialTransactionId),
      payments,
    };
  });

  return {
    items,
    summary: {
      totalReceivableRemaining,
      totalPayableRemaining,
      netPosition: totalReceivableRemaining - totalPayableRemaining,
      receivableActiveCount,
      payableActiveCount,
    },
  };
}

export async function getDebtsOverview(memberId?: string): Promise<DebtsOverviewData> {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  return fetchDebtsOverviewForUser(session.user.id, memberId);
}

export async function createDebt(input: {
  type: DebtType;
  personName: string;
  amount: number;
  memberId: string;
  dueDate?: string | null;
  note?: string | null;
  affectBalance: boolean;
  accountId?: string | null;
  date?: string;
}) {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  const trimmedName = input.personName.trim();
  if (!trimmedName) throw new Error("Nama pihak wajib diisi");
  if (!input.amount || input.amount <= 0) throw new Error("Nominal harus lebih dari 0");

  const debtType: DebtType = input.type === "PAYABLE" ? "PAYABLE" : "RECEIVABLE";
  const now = new Date();
  let initialTransactionId: string | null = null;

  if (input.affectBalance) {
    if (!input.accountId) {
      throw new Error("Rekening wajib dipilih jika mengubah saldo");
    }
    if (debtType === "RECEIVABLE") {
      const balance = await getAccountBalanceForUser(userId, input.accountId);
      if (balance < input.amount) {
        throw new Error(
          `Saldo rekening tidak mencukupi (Tersedia: Rp ${balance.toLocaleString("id-ID")})`
        );
      }
    }

    const txDate = input.date ? new Date(input.date) : now;
    const safeDate = Number.isNaN(txDate.getTime()) ? now : txDate;
    initialTransactionId = uuidv4();

    await db.insert(transactions).values({
      id: initialTransactionId,
      amount: input.amount.toString(),
      description:
        debtType === "RECEIVABLE"
          ? `[PIUTANG] Pinjaman ke ${trimmedName}`
          : `[HUTANG] Pinjaman dari ${trimmedName}`,
      date: safeDate,
      userId,
      memberId: input.memberId || null,
      type: debtType === "RECEIVABLE" ? "DEBT_OUT" : "DEBT_IN",
      accountId: input.accountId,
      createdAt: now,
    });
  }

  const debtId = uuidv4();
  const dueDateObj = input.dueDate ? new Date(input.dueDate) : null;
  await db.insert(debts).values({
    id: debtId,
    userId,
    memberId: input.memberId || null,
    type: debtType,
    personName: trimmedName,
    amount: input.amount.toString(),
    dueDate: dueDateObj && !Number.isNaN(dueDateObj.getTime()) ? dueDateObj : null,
    note: input.note?.trim() || null,
    initialTransactionId,
    createdAt: now,
    updatedAt: now,
  });

  await recordAuditLog({
    userId,
    actorName: session.user.name,
    action: "CREATE",
    entityType: "DEBT",
    entityId: debtId,
    summary: `Catat ${debtType === "RECEIVABLE" ? "piutang" : "hutang"} ${trimmedName} - Rp ${input.amount.toLocaleString("id-ID")}`,
    metadata: { type: debtType, personName: trimmedName, amount: input.amount },
  });

  revalidateDebtPaths();
  return { success: true };
}

export async function addDebtPayment(input: {
  debtId: string;
  amount: number;
  accountId: string;
  paidAt: string;
  note?: string;
}) {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  const [debt] = await db
    .select()
    .from(debts)
    .where(and(eq(debts.id, input.debtId), eq(debts.userId, userId)))
    .limit(1)
    .execute();

  if (!debt) throw new Error("Data hutang/piutang tidak ditemukan");
  if (!input.amount || input.amount <= 0) throw new Error("Nominal pembayaran harus lebih dari 0");
  if (!input.accountId) throw new Error("Rekening wajib dipilih");

  const existingPayments = await db
    .select({ amount: debtPayments.amount })
    .from(debtPayments)
    .where(and(eq(debtPayments.debtId, debt.id), eq(debtPayments.userId, userId)))
    .execute();

  const totalPaid = existingPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const remaining = Math.max(0, (Number(debt.amount) || 0) - totalPaid);

  if (remaining <= 0) throw new Error("Hutang/piutang ini sudah lunas");
  if (input.amount > remaining) {
    throw new Error(
      `Nominal melebihi sisa tagihan (Sisa: Rp ${remaining.toLocaleString("id-ID")})`
    );
  }

  const debtType: DebtType = debt.type === "PAYABLE" ? "PAYABLE" : "RECEIVABLE";
  if (debtType === "PAYABLE") {
    const balance = await getAccountBalanceForUser(userId, input.accountId);
    if (balance < input.amount) {
      throw new Error(
        `Saldo rekening tidak mencukupi (Tersedia: Rp ${balance.toLocaleString("id-ID")})`
      );
    }
  }

  const paidDate = new Date(input.paidAt);
  const safePaidDate = Number.isNaN(paidDate.getTime()) ? new Date() : paidDate;
  const now = new Date();
  const transactionId = uuidv4();
  const extraNote = input.note?.trim() ? ` - ${input.note.trim()}` : "";

  await db.insert(transactions).values({
    id: transactionId,
    amount: input.amount.toString(),
    description:
      debtType === "RECEIVABLE"
        ? `[PELUNASAN PIUTANG] Dari ${debt.personName}${extraNote}`
        : `[BAYAR HUTANG] Ke ${debt.personName}${extraNote}`,
    date: safePaidDate,
    userId,
    memberId: debt.memberId,
    type: debtType === "RECEIVABLE" ? "DEBT_IN" : "DEBT_OUT",
    accountId: input.accountId,
    createdAt: now,
  });

  await db.insert(debtPayments).values({
    id: uuidv4(),
    debtId: debt.id,
    userId,
    amount: input.amount.toString(),
    accountId: input.accountId,
    transactionId,
    paidAt: safePaidDate,
    note: input.note?.trim() || null,
    createdAt: now,
  });

  await recordAuditLog({
    userId,
    actorName: session.user.name,
    action: "CREATE",
    entityType: "DEBT",
    entityId: debt.id,
    summary: `${debtType === "RECEIVABLE" ? "Terima pelunasan piutang" : "Bayar hutang"} ${debt.personName} - Rp ${input.amount.toLocaleString("id-ID")}`,
    metadata: { type: debtType, personName: debt.personName, amount: input.amount },
  });

  revalidateDebtPaths();
  return { success: true };
}

export async function cancelDebtPayment(paymentId: string) {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  const [payment] = await db
    .select()
    .from(debtPayments)
    .where(and(eq(debtPayments.id, paymentId), eq(debtPayments.userId, userId)))
    .limit(1)
    .execute();

  if (!payment) throw new Error("Riwayat pembayaran tidak ditemukan");

  if (payment.transactionId) {
    await db
      .delete(transactions)
      .where(and(eq(transactions.id, payment.transactionId), eq(transactions.userId, userId)));
  }

  await db
    .delete(debtPayments)
    .where(and(eq(debtPayments.id, paymentId), eq(debtPayments.userId, userId)));

  await recordAuditLog({
    userId,
    actorName: session.user.name,
    action: "DELETE",
    entityType: "DEBT",
    entityId: payment.debtId,
    summary: `Batalkan pembayaran hutang/piutang - Rp ${Number(payment.amount).toLocaleString("id-ID")}`,
    metadata: { amount: Number(payment.amount) },
  });

  revalidateDebtPaths();
  return { success: true };
}

export async function deleteDebt(id: string) {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  const [debt] = await db
    .select({ initialTransactionId: debts.initialTransactionId })
    .from(debts)
    .where(and(eq(debts.id, id), eq(debts.userId, userId)))
    .limit(1)
    .execute();

  const payments = await db
    .select({ transactionId: debtPayments.transactionId })
    .from(debtPayments)
    .where(and(eq(debtPayments.debtId, id), eq(debtPayments.userId, userId)))
    .execute();

  const txIds = [
    debt?.initialTransactionId,
    ...payments.map((p) => p.transactionId),
  ].filter((txId): txId is string => Boolean(txId));

  if (txIds.length > 0) {
    await db
      .delete(transactions)
      .where(and(eq(transactions.userId, userId), inArray(transactions.id, txIds)));
  }

  await db
    .delete(debts)
    .where(and(eq(debts.id, id), eq(debts.userId, userId)));

  await recordAuditLog({
    userId,
    actorName: session.user.name,
    action: "DELETE",
    entityType: "DEBT",
    entityId: id,
    summary: "Hapus data hutang/piutang",
    metadata: { deletedLinkedTransactions: txIds.length },
  });

  revalidateDebtPaths();
  return { success: true };
}
