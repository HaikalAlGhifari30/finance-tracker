import { describe, it, expect } from "vitest";
import { addMonthsToDate, getRemainingMonths, computeGoalMonthlyPlan } from "./goal-plan";

describe("goal-plan helpers", () => {
  it("returns null when monthly plan is turned OFF", () => {
    const res = computeGoalMonthlyPlan({
      targetAmount: 100_000_000,
      currentBalance: 10_000_000,
      savedThisMonth: 0,
      isMonthlyPlanActive: false,
      planMode: "DYNAMIC",
      targetDate: "2028-12-25T00:00:00.000Z",
      manualMonthlyAmount: null,
    });

    expect(res).toBeNull();
  });

  it("divides 100jt by 24 months dynamically and keeps current-month target steady during the month", () => {
    const now = new Date("2026-12-25T10:00:00.000Z");
    const targetDate = addMonthsToDate(now, 24);
    expect(getRemainingMonths(now, targetDate)).toBe(24);

    // Start of month 1: 0 saved
    const month1Start = computeGoalMonthlyPlan({
      targetAmount: 100_000_000,
      currentBalance: 0,
      savedThisMonth: 0,
      isMonthlyPlanActive: true,
      planMode: "DYNAMIC",
      targetDate,
      manualMonthlyAmount: null,
      now,
    });
    expect(month1Start?.monthlyTarget).toBe(4_166_667);
    expect(month1Start?.shortfallThisMonth).toBe(4_166_667);
    expect(month1Start?.isMonthFulfilled).toBe(false);

    // Saved 2jt during month 1: target for month 1 stays 4.166.667, shortfall becomes 2.166.667
    const month1Mid = computeGoalMonthlyPlan({
      targetAmount: 100_000_000,
      currentBalance: 2_000_000,
      savedThisMonth: 2_000_000,
      isMonthlyPlanActive: true,
      planMode: "DYNAMIC",
      targetDate,
      manualMonthlyAmount: null,
      now,
    });
    expect(month1Mid?.monthlyTarget).toBe(4_166_667);
    expect(month1Mid?.shortfallThisMonth).toBe(2_166_667);

    // Next month (23 months left, savedThisMonth = 0): recalculates 98jt / 23
    const month2 = computeGoalMonthlyPlan({
      targetAmount: 100_000_000,
      currentBalance: 2_000_000,
      savedThisMonth: 0,
      isMonthlyPlanActive: true,
      planMode: "DYNAMIC",
      targetDate,
      manualMonthlyAmount: null,
      now: new Date("2027-01-05T10:00:00.000Z"),
    });
    expect(month2?.remainingMonths).toBe(23);
    expect(month2?.monthlyTarget).toBe(Math.ceil(98_000_000 / 23));
  });

  it("reduces future monthly target when user saves extra in an earlier month", () => {
    const targetDate = new Date("2028-12-25T00:00:00.000Z");
    const month2 = computeGoalMonthlyPlan({
      targetAmount: 100_000_000,
      currentBalance: 10_000_000,
      savedThisMonth: 0,
      isMonthlyPlanActive: true,
      planMode: "DYNAMIC",
      targetDate,
      manualMonthlyAmount: null,
      now: new Date("2027-01-05T10:00:00.000Z"),
    });

    expect(month2?.monthlyTarget).toBe(Math.ceil(90_000_000 / 23));
  });

  it("supports FIXED manual monthly target with estimated completion months", () => {
    const res = computeGoalMonthlyPlan({
      targetAmount: 12_000_000,
      currentBalance: 2_000_000,
      savedThisMonth: 1_000_000,
      isMonthlyPlanActive: true,
      planMode: "FIXED",
      targetDate: null,
      manualMonthlyAmount: 1_000_000,
    });

    expect(res).toMatchObject({
      mode: "FIXED",
      monthlyTarget: 1_000_000,
      estimatedMonths: 10,
      shortfallThisMonth: 0,
      isMonthFulfilled: true,
      isCompleted: false,
    });
  });

  it("defers monthly obligation when planStartDate is next month and lowers target on early savings", () => {
    const now = new Date("2026-12-25T10:00:00.000Z");
    const planStartDate = new Date("2027-01-01T00:00:00.000Z");
    const targetDate = addMonthsToDate(planStartDate, 24);

    const beforeStart = computeGoalMonthlyPlan({
      targetAmount: 100_000_000,
      currentBalance: 4_000_000, // saved early in Dec
      savedThisMonth: 4_000_000,
      isMonthlyPlanActive: true,
      planMode: "DYNAMIC",
      planStartDate,
      targetDate,
      manualMonthlyAmount: null,
      now,
    });

    expect(beforeStart).toMatchObject({
      isNotStartedYet: true,
      startLabel: "Jan 2027",
      shortfallThisMonth: 0,
      isMonthFulfilled: false,
      remainingMonths: 24,
      monthlyTarget: 4_000_000, // 96jt / 24
    });
  });
});
