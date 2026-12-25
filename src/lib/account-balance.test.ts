import { describe, it, expect } from "vitest";
import {
  getAccountTransactionDelta,
  computeAccountBalance,
  type AccountTransactionLike,
} from "./account-balance";

describe("getAccountTransactionDelta & computeAccountBalance", () => {
  const accA = "acc-a";
  const accB = "acc-b";

  it("handles INCOME, EXPENSE, DEBT_IN, DEBT_OUT, SAVING, and WITHDRAWAL", () => {
    expect(
      getAccountTransactionDelta(
        { type: "INCOME", amount: "100000", accountId: accA, destinationAccountId: null },
        accA
      )
    ).toEqual({ affects: true, delta: 100000, direction: "IN" });

    expect(
      getAccountTransactionDelta(
        { type: "EXPENSE", amount: 25000, accountId: accA, destinationAccountId: null },
        accA
      )
    ).toEqual({ affects: true, delta: -25000, direction: "OUT" });

    expect(
      getAccountTransactionDelta(
        { type: "DEBT_IN", amount: 50000, accountId: accA, destinationAccountId: null },
        accA
      )
    ).toEqual({ affects: true, delta: 50000, direction: "IN" });

    expect(
      getAccountTransactionDelta(
        { type: "DEBT_OUT", amount: 15000, accountId: accA, destinationAccountId: null },
        accA
      )
    ).toEqual({ affects: true, delta: -15000, direction: "OUT" });

    expect(
      getAccountTransactionDelta(
        { type: "SAVING", amount: 30000, accountId: accA, destinationAccountId: null },
        accA
      )
    ).toEqual({ affects: true, delta: -30000, direction: "OUT" });

    expect(
      getAccountTransactionDelta(
        { type: "WITHDRAWAL", amount: 10000, accountId: null, destinationAccountId: accA },
        accA
      )
    ).toEqual({ affects: true, delta: 10000, direction: "IN" });
  });

  it("handles TRANSFER out, in, self-transfer, and unrelated accounts", () => {
    const transfer: AccountTransactionLike = {
      type: "TRANSFER",
      amount: 75000,
      accountId: accA,
      destinationAccountId: accB,
    };

    expect(getAccountTransactionDelta(transfer, accA)).toEqual({
      affects: true,
      delta: -75000,
      direction: "OUT",
    });
    expect(getAccountTransactionDelta(transfer, accB)).toEqual({
      affects: true,
      delta: 75000,
      direction: "IN",
    });
    expect(
      getAccountTransactionDelta(
        { type: "TRANSFER", amount: 50000, accountId: accA, destinationAccountId: accA },
        accA
      )
    ).toEqual({ affects: true, delta: 0, direction: "IN" });
    expect(getAccountTransactionDelta(transfer, "acc-other").affects).toBe(false);
  });

  it("computes net balance across mixed transactions", () => {
    const txs: AccountTransactionLike[] = [
      { type: "INCOME", amount: "1000000", accountId: accA, destinationAccountId: null },
      { type: "EXPENSE", amount: "200000", accountId: accA, destinationAccountId: null },
      { type: "TRANSFER", amount: "300000", accountId: accA, destinationAccountId: accB },
      { type: "WITHDRAWAL", amount: "50000", accountId: null, destinationAccountId: accA },
      { type: "INCOME", amount: "999999", accountId: accB, destinationAccountId: null },
    ];

    expect(computeAccountBalance(txs, accA)).toBe(550000);
    expect(computeAccountBalance(txs, accB)).toBe(1299999);
  });
});
