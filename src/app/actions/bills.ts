"use server";

import { db } from "@/db";
import {
  recurringBills,
  billPayments,
  categories,
  accounts,
  members,
  transactions,
} from "@/db/schema";
import { getCachedSession } from "@/lib/session";
import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { v4 as uuidv4 } from "uuid";
import { recordAuditLog } from "@/lib/audit-log";

export type BillStatus = "PAID" | "OVERDUE" | "DUE_SOON" | "UPCOMING" | "INACTIVE";

export type BillType = "RECURRING" | "INSTALLMENT";

export interface RecurringBillItem {
  id: string;
  userId: string;
  memberId: string | null;
  memberName: string | null;
  name: string;
  billType: BillType;
  amount: number;
  monthlyAmount: number;
  totalAmount: number | null;
  initialPaidAmount: number;
  remainingAmount: number | null;
  currentInstallment: number | null;
  totalInstallments: number | null;
  isFullyPaid: boolean;
  dueDay: number;
  effectiveDueDay: number;
  startMonth: number | null;
  startYear: number | null;
  categoryId: string | null;
  categoryName: string | null;
  accountId: string | null;
  accountName: string | null;
  note: string | null;
  isActive: boolean;
  status: BillStatus;
  payment: {
    id: string;
    amount: number;
    transactionId: string | null;
    paidAt: string;
  } | null;
}

export interface BillsOverviewData {
  periodKey: string;
  month: number;
  year: number;
  bills: RecurringBillItem[];
  summary: {
    totalCommitted: number;
    totalPaid: number;
    totalUnpaid: number;
    activeCount: number;
    paidCount: number;
    dueAlertCount: number;
  };
}

function getPeriodKey(month: number, year: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function getEffectiveDueDay(year: number, month: number, dueDay: number): number {
  const daysInMonth = new Date(year, month, 0).getDate();
  return Math.max(1, Math.min(dueDay, daysInMonth));
}

function computeBillStatus(
  isActive: boolean,
  isPaid: boolean,
  year: number,
  month: number,
  effectiveDueDay: number
): BillStatus {
  if (!isActive) return "INACTIVE";
  if (isPaid) return "PAID";

  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const dueUtc = Date.UTC(year, month - 1, effectiveDueDay);
  const diffDays = Math.round((dueUtc - todayUtc) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return "OVERDUE";
  if (diffDays <= 3) return "DUE_SOON";
  return "UPCOMING";
}

function revalidateBillRelatedPaths() {
  revalidatePath("/dashboard/bills");
  revalidatePath("/dashboard/budget");
  revalidatePath("/dashboard/expenses");
  revalidatePath("/dashboard/accounts");
  revalidatePath("/dashboard");
}

export async function fetchBillsOverviewForUser(
  userId: string,
  month: number,
  year: number,
  memberId?: string
): Promise<BillsOverviewData> {
  const periodKey = getPeriodKey(month, year);
  const normalizedMemberId = memberId && memberId !== "all" ? memberId : undefined;

  const [billRows, paymentRows] = await Promise.all([
    db
      .select({
        id: recurringBills.id,
        userId: recurringBills.userId,
        memberId: recurringBills.memberId,
        memberName: members.name,
        name: recurringBills.name,
        billType: recurringBills.billType,
        amount: recurringBills.amount,
        totalAmount: recurringBills.totalAmount,
        initialPaidAmount: recurringBills.initialPaidAmount,
        dueDay: recurringBills.dueDay,
        startMonth: recurringBills.startMonth,
        startYear: recurringBills.startYear,
        createdAt: recurringBills.createdAt,
        categoryId: recurringBills.categoryId,
        categoryName: categories.name,
        accountId: recurringBills.accountId,
        accountName: accounts.name,
        note: recurringBills.note,
        isActive: recurringBills.isActive,
      })
      .from(recurringBills)
      .leftJoin(categories, eq(recurringBills.categoryId, categories.id))
      .leftJoin(accounts, eq(recurringBills.accountId, accounts.id))
      .leftJoin(members, eq(recurringBills.memberId, members.id))
      .where(
        and(
          eq(recurringBills.userId, userId),
          normalizedMemberId ? eq(recurringBills.memberId, normalizedMemberId) : undefined
        )
      )
      .orderBy(desc(recurringBills.isActive), asc(recurringBills.dueDay), asc(recurringBills.name))
      .execute(),
    db
      .select()
      .from(billPayments)
      .where(eq(billPayments.userId, userId))
      .execute(),
  ]);

  const paymentByBillId = new Map<string, (typeof paymentRows)[number]>();
  const priorPaidByBillId = new Map<string, number>();

  for (const p of paymentRows) {
    if (p.periodKey === periodKey) {
      paymentByBillId.set(p.billId, p);
    } else if (p.periodKey < periodKey) {
      priorPaidByBillId.set(
        p.billId,
        (priorPaidByBillId.get(p.billId) || 0) + (Number(p.amount) || 0)
      );
    }
  }

  let totalCommitted = 0;
  let totalPaid = 0;
  let totalUnpaid = 0;
  let activeCount = 0;
  let paidCount = 0;
  let dueAlertCount = 0;

  const viewedYm = year * 12 + month;
  const visibleBillRows = billRows.filter((row) => {
    const effectiveDueDay = getEffectiveDueDay(year, month, row.dueDay);
    const payment = paymentByBillId.get(row.id) || null;
    if (payment) return true;

    if (row.billType === "INSTALLMENT" && row.totalAmount != null) {
      const totalAmt = Number(row.totalAmount) || 0;
      const paidBefore =
        (Number(row.initialPaidAmount) || 0) + (priorPaidByBillId.get(row.id) || 0);
      if (totalAmt > 0 && paidBefore >= totalAmt) {
        return false;
      }
    }

    if (row.startYear != null && row.startMonth != null) {
      const startYm = row.startYear * 12 + row.startMonth;
      return viewedYm >= startYm;
    }

    // Legacy rows created mid-month after the dueDay already passed start next month
    const createdYm = row.createdAt.getFullYear() * 12 + (row.createdAt.getMonth() + 1);
    if (viewedYm < createdYm) return false;
    if (viewedYm === createdYm && row.createdAt.getDate() > effectiveDueDay) {
      return false;
    }
    return true;
  });

  const bills: RecurringBillItem[] = visibleBillRows.map((row) => {
    const monthlyAmount = Number(row.amount) || 0;
    const isInstallment = row.billType === "INSTALLMENT" && row.totalAmount != null;
    const totalAmount = isInstallment ? Number(row.totalAmount) || 0 : null;
    const initialPaidAmount = Number(row.initialPaidAmount) || 0;
    const priorPaid = priorPaidByBillId.get(row.id) || 0;
    const paidBeforeThisMonth = initialPaidAmount + priorPaid;
    const remainingBeforeThisMonth =
      totalAmount != null ? Math.max(0, totalAmount - paidBeforeThisMonth) : null;

    const dueThisMonth =
      remainingBeforeThisMonth != null
        ? Math.min(monthlyAmount, remainingBeforeThisMonth)
        : monthlyAmount;

    const effectiveDueDay = getEffectiveDueDay(year, month, row.dueDay);
    const payment = paymentByBillId.get(row.id) || null;
    const paidThisMonth = payment ? Number(payment.amount) || 0 : 0;
    const remainingAfterThisMonth =
      remainingBeforeThisMonth != null
        ? Math.max(0, remainingBeforeThisMonth - paidThisMonth)
        : null;

    const totalInstallments =
      totalAmount != null && monthlyAmount > 0
        ? Math.max(1, Math.ceil(totalAmount / monthlyAmount))
        : null;
    const currentInstallment =
      totalInstallments != null && monthlyAmount > 0
        ? Math.min(
            totalInstallments,
            Math.floor(paidBeforeThisMonth / monthlyAmount) + 1
          )
        : null;
    const isFullyPaid =
      remainingAfterThisMonth != null && remainingAfterThisMonth <= 0;

    const status = computeBillStatus(
      row.isActive,
      Boolean(payment),
      year,
      month,
      effectiveDueDay
    );

    if (row.isActive) {
      activeCount += 1;
      if (payment) {
        totalCommitted += paidThisMonth;
        totalPaid += paidThisMonth;
        paidCount += 1;
      } else {
        totalCommitted += dueThisMonth;
        totalUnpaid += dueThisMonth;
        if (status === "OVERDUE" || status === "DUE_SOON") {
          dueAlertCount += 1;
        }
      }
    }

    return {
      id: row.id,
      userId: row.userId,
      memberId: row.memberId,
      memberName: row.memberName,
      name: row.name,
      billType: isInstallment ? "INSTALLMENT" : "RECURRING",
      amount: dueThisMonth,
      monthlyAmount,
      totalAmount,
      initialPaidAmount,
      remainingAmount: remainingAfterThisMonth,
      currentInstallment,
      totalInstallments,
      isFullyPaid,
      dueDay: row.dueDay,
      effectiveDueDay,
      startMonth: row.startMonth,
      startYear: row.startYear,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      accountId: row.accountId,
      accountName: row.accountName,
      note: row.note,
      isActive: row.isActive,
      status,
      payment: payment
        ? {
            id: payment.id,
            amount: Number(payment.amount) || 0,
            transactionId: payment.transactionId,
            paidAt: payment.paidAt.toISOString(),
          }
        : null,
    };
  });

  return {
    periodKey,
    month,
    year,
    bills,
    summary: {
      totalCommitted,
      totalPaid,
      totalUnpaid,
      activeCount,
      paidCount,
      dueAlertCount,
    },
  };
}

export async function getBillsOverview(
  month: number,
  year: number,
  memberId?: string
): Promise<BillsOverviewData> {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  return fetchBillsOverviewForUser(session.user.id, month, year, memberId);
}

export async function createRecurringBill(input: {
  name: string;
  billType?: BillType;
  amount: number;
  totalAmount?: number | null;
  initialPaidAmount?: number;
  dueDay: number;
  startMonth?: number;
  startYear?: number;
  memberId: string;
  categoryId?: string | null;
  accountId?: string | null;
  note?: string | null;
}) {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");

  const trimmedName = input.name.trim();
  if (!trimmedName) throw new Error("Nama tagihan wajib diisi");
  if (!input.amount || input.amount <= 0) throw new Error("Nominal per bulan harus lebih dari 0");

  const billType: BillType = input.billType === "INSTALLMENT" ? "INSTALLMENT" : "RECURRING";
  if (billType === "INSTALLMENT") {
    if (!input.totalAmount || input.totalAmount <= 0) {
      throw new Error("Total tagihan cicilan harus lebih dari 0");
    }
  }

  const safeDueDay = Math.max(1, Math.min(31, Math.round(input.dueDay || 1)));
  const now = new Date();
  const defaultNextMonth = safeDueDay < now.getDate();
  const fallbackStart = new Date(
    now.getFullYear(),
    now.getMonth() + (defaultNextMonth ? 1 : 0),
    1
  );

  const billId = uuidv4();
  await db.insert(recurringBills).values({
    id: billId,
    userId: session.user.id,
    memberId: input.memberId || null,
    name: trimmedName,
    billType,
    amount: input.amount.toString(),
    totalAmount: billType === "INSTALLMENT" && input.totalAmount ? input.totalAmount.toString() : null,
    initialPaidAmount:
      billType === "INSTALLMENT" && input.initialPaidAmount
        ? Math.max(0, input.initialPaidAmount).toString()
        : "0",
    dueDay: safeDueDay,
    startMonth: input.startMonth ?? fallbackStart.getMonth() + 1,
    startYear: input.startYear ?? fallbackStart.getFullYear(),
    categoryId: input.categoryId || null,
    accountId: input.accountId || null,
    note: input.note?.trim() || null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  await recordAuditLog({
    userId: session.user.id,
    actorName: session.user.name,
    action: "CREATE",
    entityType: "BILL",
    entityId: billId,
    summary: `Tambah ${billType === "INSTALLMENT" ? "cicilan" : "tagihan"} ${trimmedName} - Rp ${input.amount.toLocaleString("id-ID")}`,
    metadata: { name: trimmedName, billType, amount: input.amount },
  });

  revalidateBillRelatedPaths();
  return { success: true };
}

export async function updateRecurringBill(
  id: string,
  input: {
    name: string;
    billType?: BillType;
    amount: number;
    totalAmount?: number | null;
    initialPaidAmount?: number;
    dueDay: number;
    startMonth?: number;
    startYear?: number;
    memberId: string;
    categoryId?: string | null;
    accountId?: string | null;
    note?: string | null;
  }
) {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");

  const trimmedName = input.name.trim();
  if (!trimmedName) throw new Error("Nama tagihan wajib diisi");
  if (!input.amount || input.amount <= 0) throw new Error("Nominal per bulan harus lebih dari 0");

  const billType: BillType = input.billType === "INSTALLMENT" ? "INSTALLMENT" : "RECURRING";
  if (billType === "INSTALLMENT" && (!input.totalAmount || input.totalAmount <= 0)) {
    throw new Error("Total tagihan cicilan harus lebih dari 0");
  }

  const safeDueDay = Math.max(1, Math.min(31, Math.round(input.dueDay || 1)));

  await db
    .update(recurringBills)
    .set({
      memberId: input.memberId || null,
      name: trimmedName,
      billType,
      amount: input.amount.toString(),
      totalAmount: billType === "INSTALLMENT" && input.totalAmount ? input.totalAmount.toString() : null,
      initialPaidAmount:
        billType === "INSTALLMENT" && input.initialPaidAmount
          ? Math.max(0, input.initialPaidAmount).toString()
          : "0",
      dueDay: safeDueDay,
      ...(input.startMonth != null ? { startMonth: input.startMonth } : {}),
      ...(input.startYear != null ? { startYear: input.startYear } : {}),
      categoryId: input.categoryId || null,
      accountId: input.accountId || null,
      note: input.note?.trim() || null,
      updatedAt: new Date(),
    })
    .where(and(eq(recurringBills.id, id), eq(recurringBills.userId, session.user.id)));

  await recordAuditLog({
    userId: session.user.id,
    actorName: session.user.name,
    action: "UPDATE",
    entityType: "BILL",
    entityId: id,
    summary: `Ubah tagihan ${trimmedName} - Rp ${input.amount.toLocaleString("id-ID")}`,
    metadata: { name: trimmedName, billType, amount: input.amount },
  });

  revalidateBillRelatedPaths();
  return { success: true };
}

export async function toggleRecurringBillActive(id: string, isActive: boolean) {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");

  await db
    .update(recurringBills)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(recurringBills.id, id), eq(recurringBills.userId, session.user.id)));

  await recordAuditLog({
    userId: session.user.id,
    actorName: session.user.name,
    action: "UPDATE",
    entityType: "BILL",
    entityId: id,
    summary: `${isActive ? "Aktifkan" : "Nonaktifkan"} tagihan`,
    metadata: { isActive },
  });

  revalidateBillRelatedPaths();
  return { success: true };
}

export async function deleteRecurringBill(id: string) {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  const payments = await db
    .select({ transactionId: billPayments.transactionId })
    .from(billPayments)
    .where(and(eq(billPayments.billId, id), eq(billPayments.userId, userId)))
    .execute();

  const txIds = payments
    .map((p) => p.transactionId)
    .filter((txId): txId is string => Boolean(txId));

  if (txIds.length > 0) {
    await db
      .delete(transactions)
      .where(and(eq(transactions.userId, userId), inArray(transactions.id, txIds)));
  }

  await db
    .delete(recurringBills)
    .where(and(eq(recurringBills.id, id), eq(recurringBills.userId, userId)));

  await recordAuditLog({
    userId,
    actorName: session.user.name,
    action: "DELETE",
    entityType: "BILL",
    entityId: id,
    summary: "Hapus tagihan rutin/cicilan",
    metadata: { deletedLinkedTransactions: txIds.length },
  });

  revalidateBillRelatedPaths();
  return { success: true };
}

export async function payRecurringBill(input: {
  billId: string;
  month: number;
  year: number;
  amount: number;
  accountId: string;
  paidAt: string;
  note?: string;
}) {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  const [bill] = await db
    .select()
    .from(recurringBills)
    .where(and(eq(recurringBills.id, input.billId), eq(recurringBills.userId, userId)))
    .limit(1)
    .execute();

  if (!bill) throw new Error("Tagihan tidak ditemukan");
  if (!input.amount || input.amount <= 0) throw new Error("Nominal pembayaran tidak valid");
  if (!input.accountId) throw new Error("Rekening sumber wajib dipilih");

  const periodKey = getPeriodKey(input.month, input.year);
  const [existing] = await db
    .select({ id: billPayments.id })
    .from(billPayments)
    .where(
      and(
        eq(billPayments.billId, bill.id),
        eq(billPayments.userId, userId),
        eq(billPayments.periodKey, periodKey)
      )
    )
    .limit(1)
    .execute();

  if (existing) {
    throw new Error("Tagihan pada periode ini sudah dibayar");
  }

  // Verify selected account has sufficient balance (prevent negative balance)
  const accountTxRows = await db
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
          eq(transactions.accountId, input.accountId),
          eq(transactions.destinationAccountId, input.accountId)
        )
      )
    )
    .execute();

  let accountBalance = 0;
  for (const t of accountTxRows) {
    const amt = Number(t.amount) || 0;
    if (t.type === "INCOME" && t.accountId === input.accountId) {
      accountBalance += amt;
    } else if (t.type === "DEBT_IN" && t.accountId === input.accountId) {
      accountBalance += amt;
    } else if (t.type === "DEBT_OUT" && t.accountId === input.accountId) {
      accountBalance -= amt;
    } else if (t.type === "EXPENSE" && t.accountId === input.accountId) {
      accountBalance -= amt;
    } else if (t.type === "TRANSFER") {
      if (t.destinationAccountId === input.accountId) accountBalance += amt;
      if (t.accountId === input.accountId) accountBalance -= amt;
    } else if (t.type === "SAVING" && t.accountId === input.accountId) {
      accountBalance -= amt;
    } else if (t.type === "WITHDRAWAL" && t.destinationAccountId === input.accountId) {
      accountBalance += amt;
    }
  }

  if (accountBalance < input.amount) {
    throw new Error(
      `Saldo rekening tidak mencukupi (Tersedia: Rp ${accountBalance.toLocaleString("id-ID")})`
    );
  }

  const paidDate = new Date(input.paidAt);
  const safePaidDate = Number.isNaN(paidDate.getTime()) ? new Date() : paidDate;
  const now = new Date();
  const transactionId = uuidv4();
  const extraNote = input.note?.trim() ? ` - ${input.note.trim()}` : "";

  await db.insert(transactions).values({
    id: transactionId,
    amount: input.amount.toString(),
    description: `[TAGIHAN] ${bill.name}${extraNote}`,
    date: safePaidDate,
    userId,
    memberId: bill.memberId,
    type: "EXPENSE",
    categoryId: bill.categoryId,
    accountId: input.accountId,
    createdAt: now,
  });

  await db.insert(billPayments).values({
    id: uuidv4(),
    billId: bill.id,
    userId,
    periodKey,
    amount: input.amount.toString(),
    transactionId,
    paidAt: safePaidDate,
    createdAt: now,
  });

  await recordAuditLog({
    userId,
    actorName: session.user.name,
    action: "CREATE",
    entityType: "BILL",
    entityId: bill.id,
    summary: `Bayar tagihan ${bill.name} (${periodKey}) - Rp ${input.amount.toLocaleString("id-ID")}`,
    metadata: { billName: bill.name, periodKey, amount: input.amount },
  });

  revalidateBillRelatedPaths();
  return { success: true };
}

export async function cancelBillPayment(paymentId: string) {
  const session = await getCachedSession();
  if (!session?.user) throw new Error("Unauthorized");
  const userId = session.user.id;

  const [payment] = await db
    .select()
    .from(billPayments)
    .where(and(eq(billPayments.id, paymentId), eq(billPayments.userId, userId)))
    .limit(1)
    .execute();

  if (!payment) throw new Error("Riwayat pembayaran tidak ditemukan");

  if (payment.transactionId) {
    await db
      .delete(transactions)
      .where(and(eq(transactions.id, payment.transactionId), eq(transactions.userId, userId)));
  }

  await db
    .delete(billPayments)
    .where(and(eq(billPayments.id, paymentId), eq(billPayments.userId, userId)));

  await recordAuditLog({
    userId,
    actorName: session.user.name,
    action: "DELETE",
    entityType: "BILL",
    entityId: payment.billId,
    summary: `Batalkan pembayaran tagihan (${payment.periodKey}) - Rp ${Number(payment.amount).toLocaleString("id-ID")}`,
    metadata: { periodKey: payment.periodKey, amount: Number(payment.amount) },
  });

  revalidateBillRelatedPaths();
  return { success: true };
}
