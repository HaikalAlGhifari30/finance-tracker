import { describe, it, expect } from "vitest";
import { buildDueReminders } from "./due-reminders";
import type { RecurringBillItem } from "@/app/actions/bills";
import type { DebtItem } from "@/app/actions/debts";

function makeBill(overrides: Partial<RecurringBillItem>): RecurringBillItem {
  const dueDay = overrides.dueDay ?? 25;
  return {
    id: "bill-1",
    userId: "user-1",
    memberId: null,
    memberName: null,
    name: "Internet",
    billType: "RECURRING",
    amount: 300000,
    monthlyAmount: 300000,
    totalAmount: null,
    initialPaidAmount: 0,
    remainingAmount: null,
    currentInstallment: null,
    totalInstallments: null,
    isFullyPaid: false,
    dueDay,
    effectiveDueDay: dueDay,
    startMonth: 1,
    startYear: 2026,
    categoryId: null,
    categoryName: null,
    accountId: null,
    accountName: null,
    note: null,
    isActive: true,
    status: "DUE_SOON",
    payment: null,
    ...overrides,
  };
}

function makeDebt(overrides: Partial<DebtItem>): DebtItem {
  return {
    id: "debt-1",
    userId: "user-1",
    type: "PAYABLE",
    personName: "Budi",
    amount: 500000,
    paidAmount: 0,
    remainingAmount: 500000,
    dueDate: "2026-12-26T00:00:00.000Z",
    note: null,
    memberId: null,
    memberName: null,
    status: "ACTIVE",
    hasInitialTx: false,
    payments: [],
    ...overrides,
  };
}

describe("buildDueReminders", () => {
  const today = {
    year: 2026,
    month: 12,
    day: 25,
    dayMs: Date.UTC(2026, 11, 25),
  };

  it("includes overdue, today, and H+3 bills while skipping paid and inactive bills", () => {
    const bills = [
      makeBill({ id: "b-overdue", name: "Listrik", dueDay: 23, status: "OVERDUE" }),
      makeBill({ id: "b-today", name: "Air", dueDay: 25, status: "DUE_SOON" }),
      makeBill({ id: "b-h3", name: "Cicilan", billType: "INSTALLMENT", dueDay: 28, status: "UPCOMING" }),
      makeBill({ id: "b-far", name: "Sewa", dueDay: 30, status: "UPCOMING" }),
      makeBill({ id: "b-paid", name: "Sudah Bayar", dueDay: 25, status: "PAID" }),
      makeBill({ id: "b-inactive", name: "Nonaktif", dueDay: 25, isActive: false }),
    ];

    const reminders = buildDueReminders({
      today,
      currentMonthBills: bills,
      currentMonth: 12,
      currentYear: 2026,
      debts: [],
      maxDaysAhead: 3,
    });

    expect(reminders.map((r) => r.id)).toEqual([
      "bill-b-overdue-2026-12",
      "bill-b-today-2026-12",
      "bill-b-h3-2026-12",
    ]);
    expect(reminders[0].daysUntilDue).toBe(-2);
    expect(reminders[1].daysUntilDue).toBe(0);
    expect(reminders[2].daysUntilDue).toBe(3);
    expect(reminders[2].kind).toBe("BILL_INSTALLMENT");
  });

  it("includes PAYABLE and RECEIVABLE debts within window and skips PAID debts", () => {
    const debts = [
      makeDebt({ id: "d-pay", type: "PAYABLE", personName: "Andi", dueDate: "2026-12-26T00:00:00.000Z" }),
      makeDebt({ id: "d-rec", type: "RECEIVABLE", personName: "Siti", dueDate: "2026-12-25T00:00:00.000Z" }),
      makeDebt({ id: "d-paid", status: "PAID", remainingAmount: 0, dueDate: "2026-12-25T00:00:00.000Z" }),
    ];

    const reminders = buildDueReminders({
      today,
      currentMonthBills: [],
      currentMonth: 12,
      currentYear: 2026,
      debts,
      maxDaysAhead: 3,
    });

    expect(reminders).toHaveLength(2);
    expect(reminders[0]).toMatchObject({
      id: "debt-d-rec",
      kind: "DEBT_RECEIVABLE",
      direction: "COLLECT",
      daysUntilDue: 0,
    });
    expect(reminders[1]).toMatchObject({
      id: "debt-d-pay",
      kind: "DEBT_PAYABLE",
      direction: "PAY",
      daysUntilDue: 1,
    });
  });
});
