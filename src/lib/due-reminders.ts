import type { RecurringBillItem } from "@/app/actions/bills";
import type { DebtItem } from "@/app/actions/debts";

export type DueReminderKind =
  | "BILL_RECURRING"
  | "BILL_INSTALLMENT"
  | "DEBT_PAYABLE"
  | "DEBT_RECEIVABLE";

export type DueReminderDirection = "PAY" | "COLLECT";

export interface DueReminderItem {
  id: string;
  title: string;
  subtitle?: string | null;
  amount: number;
  kind: DueReminderKind;
  direction: DueReminderDirection;
  daysUntilDue: number;
  dueDateLabel: string;
  href: string;
}

const SHORT_MONTHS_ID = [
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

function toDayMs(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day);
}

function formatWibDateLabel(year: number, month: number, day: number): string {
  const mLabel = SHORT_MONTHS_ID[month - 1] || String(month);
  return `${day} ${mLabel} ${year}`;
}

export function getTodayWib(): {
  year: number;
  month: number;
  day: number;
  dayMs: number;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return {
    year,
    month,
    day,
    dayMs: toDayMs(year, month, day),
  };
}

function getIsoDateWib(iso: string): {
  year: number;
  month: number;
  day: number;
  dayMs: number;
} | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);

  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return {
    year,
    month,
    day,
    dayMs: toDayMs(year, month, day),
  };
}

export function buildDueReminders(params: {
  today: { year: number; month: number; day: number; dayMs: number };
  currentMonthBills: RecurringBillItem[];
  currentMonth: number;
  currentYear: number;
  nextMonthBills?: RecurringBillItem[];
  nextMonth?: number;
  nextYear?: number;
  debts: DebtItem[];
  maxDaysAhead?: number;
}): DueReminderItem[] {
  const {
    today,
    currentMonthBills,
    currentMonth,
    currentYear,
    nextMonthBills = [],
    nextMonth,
    nextYear,
    debts,
    maxDaysAhead = 3,
  } = params;

  const items: DueReminderItem[] = [];
  const seenBillIds = new Set<string>();

  const pushBill = (bill: RecurringBillItem, y: number, m: number, requireNonNegative: boolean) => {
    if (!bill.isActive || bill.isFullyPaid || bill.status === "PAID" || bill.status === "INACTIVE" || bill.payment) {
      return;
    }
    const dueMs = toDayMs(y, m, bill.effectiveDueDay);
    const daysUntilDue = Math.round((dueMs - today.dayMs) / 86400000);
    if (requireNonNegative && daysUntilDue < 0) return;
    if (daysUntilDue > maxDaysAhead) return;

    seenBillIds.add(bill.id);
    items.push({
      id: `bill-${bill.id}-${y}-${m}`,
      title: bill.name,
      subtitle:
        bill.billType === "INSTALLMENT" && bill.currentInstallment && bill.totalInstallments
          ? `Cicilan ke-${bill.currentInstallment}/${bill.totalInstallments}`
          : bill.memberName || null,
      amount: bill.monthlyAmount || bill.amount,
      kind: bill.billType === "INSTALLMENT" ? "BILL_INSTALLMENT" : "BILL_RECURRING",
      direction: "PAY",
      daysUntilDue,
      dueDateLabel: formatWibDateLabel(y, m, bill.effectiveDueDay),
      href: "/dashboard/bills",
    });
  };

  for (const bill of currentMonthBills) {
    pushBill(bill, currentYear, currentMonth, false);
  }

  if (nextMonth && nextYear && nextMonthBills.length > 0) {
    for (const bill of nextMonthBills) {
      if (seenBillIds.has(bill.id)) continue;
      pushBill(bill, nextYear, nextMonth, true);
    }
  }

  for (const debt of debts) {
    if (debt.status === "PAID" || debt.remainingAmount <= 0 || !debt.dueDate) continue;
    const dueWib = getIsoDateWib(debt.dueDate);
    if (!dueWib) continue;

    const daysUntilDue = Math.round((dueWib.dayMs - today.dayMs) / 86400000);
    if (daysUntilDue > maxDaysAhead) continue;

    items.push({
      id: `debt-${debt.id}`,
      title: debt.personName,
      subtitle: debt.memberName || null,
      amount: debt.remainingAmount,
      kind: debt.type === "RECEIVABLE" ? "DEBT_RECEIVABLE" : "DEBT_PAYABLE",
      direction: debt.type === "RECEIVABLE" ? "COLLECT" : "PAY",
      daysUntilDue,
      dueDateLabel: formatWibDateLabel(dueWib.year, dueWib.month, dueWib.day),
      href: "/dashboard/debts",
    });
  }

  items.sort((a, b) => {
    if (a.daysUntilDue !== b.daysUntilDue) return a.daysUntilDue - b.daysUntilDue;
    return b.amount - a.amount;
  });

  return items;
}
