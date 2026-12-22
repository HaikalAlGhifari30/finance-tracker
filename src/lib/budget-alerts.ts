export interface BudgetAlertItem {
  categoryId: string;
  categoryName: string;
  allocated: number;
  spent: number;
  remaining: number;
  percent: number;
  level: "WARNING" | "OVER";
}

/**
 * Computes budget warnings for categories reaching >=80% (WARNING) or >=100% (OVER).
 * Sorted with OVER items first, then highest utilization percentage.
 */
export function computeBudgetAlerts(
  items: Array<{
    categoryId: string;
    categoryName: string;
    amount: number;
  }>,
  categoryExpenses: Record<string, number>
): BudgetAlertItem[] {
  const alerts: BudgetAlertItem[] = [];

  for (const item of items) {
    const allocated = Number(item.amount) || 0;
    if (allocated <= 0) continue;

    const spent = Number(categoryExpenses[item.categoryId]) || 0;
    const rawPercent = (spent / allocated) * 100;

    if (rawPercent >= 80) {
      alerts.push({
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        allocated,
        spent,
        remaining: allocated - spent,
        percent: Math.round(rawPercent),
        level: rawPercent >= 100 ? "OVER" : "WARNING",
      });
    }
  }

  return alerts.sort((a, b) => {
    if (a.level !== b.level) return a.level === "OVER" ? -1 : 1;
    return b.percent - a.percent;
  });
}
