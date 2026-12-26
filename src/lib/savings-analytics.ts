export interface SavingsHistoryLike {
  amount: string | number;
  date: string | Date;
  type: string;
  accountId?: string | null;
  description?: string | null;
}

export interface MonthlySavingsPoint {
  monthIndex: number; // 0..11
  label: string;
  inflow: number; // SAVING
  withdrawn: number; // WITHDRAWAL back to account
  spentFromSavings: number; // EXPENSE with !accountId (e.g. gold purchase, direct expense)
  outflow: number; // withdrawn + spentFromSavings
  net: number; // inflow - outflow
  endingBalance: number; // running balance at end of month
}

export interface SavingsAnalyticsSummary {
  year: number;
  points: MonthlySavingsPoint[];
  totalInflow: number;
  totalWithdrawn: number;
  totalSpentFromSavings: number;
  totalOutflow: number;
  netChange: number;
  startingBalance: number;
  endingBalance: number;
}

const MONTH_LABELS_ID = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

/**
 * Computes monthly savings rotation (inflow, withdrawal, direct spending like gold, net, and cumulative balance)
 * for a target calendar year from all savings-related transactions.
 */
export function buildSavingsAnalytics(
  transactions: SavingsHistoryLike[],
  year: number
): SavingsAnalyticsSummary {
  let startingBalance = 0;

  const points: MonthlySavingsPoint[] = MONTH_LABELS_ID.map((label, monthIndex) => ({
    monthIndex,
    label,
    inflow: 0,
    withdrawn: 0,
    spentFromSavings: 0,
    outflow: 0,
    net: 0,
    endingBalance: 0,
  }));

  for (const tx of transactions) {
    const amt = Number(tx.amount) || 0;
    if (amt <= 0) continue;

    const d = tx.date instanceof Date ? tx.date : new Date(tx.date);
    if (Number.isNaN(d.getTime())) continue;

    const txYear = d.getFullYear();
    const txMonth = d.getMonth();

    const isSaving = tx.type === "SAVING";
    const isWithdrawal = tx.type === "WITHDRAWAL";
    const isDirectExpense = tx.type === "EXPENSE" && !tx.accountId;

    if (!isSaving && !isWithdrawal && !isDirectExpense) continue;

    if (txYear < year) {
      if (isSaving) startingBalance += amt;
      else startingBalance -= amt;
      continue;
    }

    if (txYear === year) {
      const bucket = points[txMonth];
      if (!bucket) continue;
      if (isSaving) {
        bucket.inflow += amt;
      } else if (isWithdrawal) {
        bucket.withdrawn += amt;
      } else if (isDirectExpense) {
        bucket.spentFromSavings += amt;
      }
    }
  }

  let running = startingBalance;
  let totalInflow = 0;
  let totalWithdrawn = 0;
  let totalSpentFromSavings = 0;

  for (const p of points) {
    p.outflow = p.withdrawn + p.spentFromSavings;
    p.net = p.inflow - p.outflow;
    running += p.net;
    p.endingBalance = running;

    totalInflow += p.inflow;
    totalWithdrawn += p.withdrawn;
    totalSpentFromSavings += p.spentFromSavings;
  }

  const totalOutflow = totalWithdrawn + totalSpentFromSavings;
  const netChange = totalInflow - totalOutflow;

  return {
    year,
    points,
    totalInflow,
    totalWithdrawn,
    totalSpentFromSavings,
    totalOutflow,
    netChange,
    startingBalance,
    endingBalance: running,
  };
}
