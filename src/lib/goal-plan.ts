export type GoalPlanMode = "DYNAMIC" | "FIXED";

export interface GoalPlanInput {
  targetAmount: number;
  currentBalance: number;
  savedThisMonth: number;
  isMonthlyPlanActive: boolean;
  planMode: string;
  planStartDate?: Date | string | null;
  targetDate: Date | string | null | undefined;
  manualMonthlyAmount: number | string | null | undefined;
  now?: Date;
}

export interface GoalMonthlyPlanSummary {
  mode: GoalPlanMode;
  isCompleted: boolean;
  isOverdue: boolean;
  isNotStartedYet: boolean;
  startLabel: string | null;
  remainingTarget: number;
  remainingMonths: number | null;
  estimatedMonths: number | null;
  monthlyTarget: number;
  savedThisMonth: number;
  shortfallThisMonth: number;
  isMonthFulfilled: boolean;
  targetDateIso: string | null;
}

const SHORT_MONTHS_ID = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

export function formatShortMonthYearId(d: Date): string {
  return `${SHORT_MONTHS_ID[d.getMonth()] || ""} ${d.getFullYear()}`.trim();
}

export function getStartOfNextMonth(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
}

/**
 * Adds a whole number of months to a date, preserving day-of-month where possible.
 */
export function addMonthsToDate(from: Date, months: number): Date {
  const safeMonths = Math.max(1, Math.round(months));
  const d = new Date(from.getTime());
  const originalDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + safeMonths);
  const lastDayOfTargetMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(originalDay, lastDayOfTargetMonth));
  return d;
}

/**
 * Returns remaining months from `from` to `targetDate` (0 if target month is in the past, >= 1 otherwise).
 */
export function getRemainingMonths(from: Date, targetDate: Date): number {
  const monthDiff =
    (targetDate.getFullYear() - from.getFullYear()) * 12 +
    (targetDate.getMonth() - from.getMonth());

  if (monthDiff < 0) return 0;
  return monthDiff === 0 ? 1 : monthDiff;
}

/**
 * Computes the monthly savings target and current-month fulfillment status for a goal.
 * Returns null when `isMonthlyPlanActive` is false.
 */
export function computeGoalMonthlyPlan(input: GoalPlanInput): GoalMonthlyPlanSummary | null {
  if (!input.isMonthlyPlanActive) return null;

  const now = input.now ?? new Date();
  const mode: GoalPlanMode = input.planMode === "FIXED" ? "FIXED" : "DYNAMIC";
  const targetAmount = Math.max(0, Number(input.targetAmount) || 0);
  const currentBalance = Math.max(0, Number(input.currentBalance) || 0);
  const savedThisMonth = Math.max(0, Number(input.savedThisMonth) || 0);
  const remainingTarget = Math.max(0, targetAmount - currentBalance);
  const isCompleted = targetAmount > 0 && remainingTarget <= 0;

  let parsedStartDate: Date | null = null;
  if (input.planStartDate) {
    const s = input.planStartDate instanceof Date ? input.planStartDate : new Date(input.planStartDate);
    if (!Number.isNaN(s.getTime())) parsedStartDate = s;
  }

  const isNotStartedYet = Boolean(
    !isCompleted &&
      parsedStartDate &&
      (parsedStartDate.getFullYear() > now.getFullYear() ||
        (parsedStartDate.getFullYear() === now.getFullYear() &&
          parsedStartDate.getMonth() > now.getMonth()))
  );
  const startLabel = isNotStartedYet && parsedStartDate ? formatShortMonthYearId(parsedStartDate) : null;

  let parsedTargetDate: Date | null = null;
  if (input.targetDate) {
    const d = input.targetDate instanceof Date ? input.targetDate : new Date(input.targetDate);
    if (!Number.isNaN(d.getTime())) parsedTargetDate = d;
  }

  if (mode === "FIXED") {
    const monthlyTarget = Math.max(0, Math.round(Number(input.manualMonthlyAmount) || 0));
    const estimatedMonths =
      isCompleted
        ? 0
        : monthlyTarget > 0
          ? Math.ceil(remainingTarget / monthlyTarget)
          : null;
    const shortfallThisMonth =
      isCompleted || isNotStartedYet ? 0 : Math.max(0, monthlyTarget - savedThisMonth);
    const isMonthFulfilled =
      isCompleted || (!isNotStartedYet && monthlyTarget > 0 && savedThisMonth >= monthlyTarget);

    return {
      mode,
      isCompleted,
      isOverdue: false,
      isNotStartedYet,
      startLabel,
      remainingTarget,
      remainingMonths: null,
      estimatedMonths,
      monthlyTarget,
      savedThisMonth,
      shortfallThisMonth,
      isMonthFulfilled,
      targetDateIso: parsedTargetDate ? parsedTargetDate.toISOString() : null,
    };
  }

  const effectiveAnchor = isNotStartedYet && parsedStartDate ? parsedStartDate : now;
  const remainingMonths = parsedTargetDate ? getRemainingMonths(effectiveAnchor, parsedTargetDate) : 0;
  const isOverdue = Boolean(!isNotStartedYet && parsedTargetDate && remainingMonths === 0 && !isCompleted);

  let monthlyTarget = 0;
  if (!isCompleted) {
    if (remainingMonths > 0) {
      const baseRemaining = isNotStartedYet ? remainingTarget : remainingTarget + savedThisMonth;
      monthlyTarget = Math.ceil(baseRemaining / remainingMonths);
    } else {
      monthlyTarget = Math.ceil(remainingTarget);
    }
  }

  const shortfallThisMonth =
    isCompleted || isNotStartedYet ? 0 : Math.max(0, monthlyTarget - savedThisMonth);
  const isMonthFulfilled =
    isCompleted || (!isNotStartedYet && monthlyTarget > 0 && savedThisMonth >= monthlyTarget);

  return {
    mode,
    isCompleted,
    isOverdue,
    isNotStartedYet,
    startLabel,
    remainingTarget,
    remainingMonths: parsedTargetDate ? remainingMonths : null,
    estimatedMonths: parsedTargetDate ? remainingMonths : null,
    monthlyTarget,
    savedThisMonth,
    shortfallThisMonth,
    isMonthFulfilled,
    targetDateIso: parsedTargetDate ? parsedTargetDate.toISOString() : null,
  };
}
