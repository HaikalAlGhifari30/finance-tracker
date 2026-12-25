export interface AccountTransactionLike {
  type: string;
  amount: string | number;
  accountId: string | null;
  destinationAccountId: string | null;
}

/**
 * Computes whether a transaction affects targetAccountId and its signed balance delta.
 */
export function getAccountTransactionDelta(
  t: AccountTransactionLike,
  targetAccountId: string
): { affects: boolean; delta: number; direction: "IN" | "OUT" } {
  const amount = Number(t.amount) || 0;
  if (t.type === "INCOME" && t.accountId === targetAccountId) {
    return { affects: true, delta: amount, direction: "IN" };
  }
  if (t.type === "EXPENSE" && t.accountId === targetAccountId) {
    return { affects: true, delta: -amount, direction: "OUT" };
  }
  if (t.type === "DEBT_IN" && t.accountId === targetAccountId) {
    return { affects: true, delta: amount, direction: "IN" };
  }
  if (t.type === "DEBT_OUT" && t.accountId === targetAccountId) {
    return { affects: true, delta: -amount, direction: "OUT" };
  }
  if (t.type === "TRANSFER") {
    const isIn = t.destinationAccountId === targetAccountId;
    const isOut = t.accountId === targetAccountId;
    if (isIn && !isOut) return { affects: true, delta: amount, direction: "IN" };
    if (isOut && !isIn) return { affects: true, delta: -amount, direction: "OUT" };
    if (isIn && isOut) return { affects: true, delta: 0, direction: "IN" };
  }
  if (t.type === "SAVING" && t.accountId === targetAccountId) {
    return { affects: true, delta: -amount, direction: "OUT" };
  }
  if (t.type === "WITHDRAWAL" && t.destinationAccountId === targetAccountId) {
    return { affects: true, delta: amount, direction: "IN" };
  }
  return { affects: false, delta: 0, direction: "OUT" };
}

/**
 * Sums all transaction deltas for a given account ID.
 */
export function computeAccountBalance(
  txs: AccountTransactionLike[],
  targetAccountId: string
): number {
  let balance = 0;
  for (const t of txs) {
    const { affects, delta } = getAccountTransactionDelta(t, targetAccountId);
    if (affects) balance += delta;
  }
  return balance;
}
