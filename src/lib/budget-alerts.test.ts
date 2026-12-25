import { describe, it, expect } from "vitest";
import { computeBudgetAlerts } from "./budget-alerts";

describe("computeBudgetAlerts", () => {
  it("flags >=80% as WARNING and >=100% as OVER, ignoring <80% and zero budgets", () => {
    const alerts = computeBudgetAlerts(
      [
        { categoryId: "food", categoryName: "Makan", amount: 1_000_000 },
        { categoryId: "transport", categoryName: "Transport", amount: 500_000 },
        { categoryId: "shopping", categoryName: "Belanja", amount: 1_000_000 },
        { categoryId: "zero", categoryName: "Nol", amount: 0 },
      ],
      {
        food: 850_000,      // 85% -> WARNING
        transport: 600_000, // 120% -> OVER
        shopping: 500_000,  // 50% -> ignored
        zero: 100_000,      // 0 allocation -> ignored
      }
    );

    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toMatchObject({
      categoryId: "transport",
      level: "OVER",
      percent: 120,
      remaining: -100_000,
    });
    expect(alerts[1]).toMatchObject({
      categoryId: "food",
      level: "WARNING",
      percent: 85,
      remaining: 150_000,
    });
  });

  it("sorts OVER items first, then by highest utilization percentage", () => {
    const alerts = computeBudgetAlerts(
      [
        { categoryId: "a", categoryName: "A", amount: 100 },
        { categoryId: "b", categoryName: "B", amount: 100 },
        { categoryId: "c", categoryName: "C", amount: 100 },
      ],
      { a: 95, b: 110, c: 150 }
    );

    expect(alerts.map((x) => x.categoryId)).toEqual(["c", "b", "a"]);
  });
});
