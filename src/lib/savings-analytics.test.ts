import { describe, it, expect } from "vitest";
import { buildSavingsAnalytics } from "./savings-analytics";

describe("buildSavingsAnalytics", () => {
  it("tracks starting balance, monthly inflow, withdrawal, and gold/direct spending", () => {
    const txs = [
      // Prior year 2025: +5jt
      { type: "SAVING", amount: 5_000_000, date: "2025-11-10T10:00:00.000Z", accountId: "acc-1" },
      // Jan 2026: +3jt
      { type: "SAVING", amount: 3_000_000, date: "2026-01-15T10:00:00.000Z", accountId: "acc-1" },
      // Feb 2026: +1jt, -4.5jt spent from savings (e.g. gold purchase)
      { type: "SAVING", amount: 1_000_000, date: "2026-02-05T10:00:00.000Z", accountId: "acc-1" },
      { type: "EXPENSE", amount: 4_500_000, date: "2026-02-20T10:00:00.000Z", accountId: null },
      // Mar 2026: -500rb withdrawn back to account
      { type: "WITHDRAWAL", amount: 500_000, date: "2026-03-10T10:00:00.000Z", accountId: null },
      // Internal ALLOCATION should be ignored in pool total
      { type: "ALLOCATION", amount: 2_000_000, date: "2026-03-12T10:00:00.000Z", accountId: null },
    ];

    const res = buildSavingsAnalytics(txs, 2026);

    expect(res.startingBalance).toBe(5_000_000);
    expect(res.totalInflow).toBe(4_000_000);
    expect(res.totalSpentFromSavings).toBe(4_500_000);
    expect(res.totalWithdrawn).toBe(500_000);
    expect(res.totalOutflow).toBe(5_000_000);
    expect(res.netChange).toBe(-1_000_000);
    expect(res.endingBalance).toBe(4_000_000);

    // Jan
    expect(res.points[0]).toMatchObject({
      inflow: 3_000_000,
      outflow: 0,
      net: 3_000_000,
      endingBalance: 8_000_000,
    });
    // Feb (net -3.5jt)
    expect(res.points[1]).toMatchObject({
      inflow: 1_000_000,
      spentFromSavings: 4_500_000,
      outflow: 4_500_000,
      net: -3_500_000,
      endingBalance: 4_500_000,
    });
    // Mar (net -500rb)
    expect(res.points[2]).toMatchObject({
      withdrawn: 500_000,
      net: -500_000,
      endingBalance: 4_000_000,
    });
  });
});
