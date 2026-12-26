import { db } from "@/db";
import { transactions, categories, goals, accounts } from "@/db/schema";
import { getCachedSession } from "@/lib/session";
import { eq, and, sql } from "drizzle-orm";
import { members } from "@/db/schema";
import { redirect } from "next/navigation";
import SavingsClientPage from "./SavingsClientPage";
import { getMembers } from "@/app/actions/members";

export default async function SavingsPage() {
  const session = await getCachedSession();

  if (!session?.user) redirect("/");

  const userId = session.user.id;

  const [goalsData, allUserTransactions, membersData, rawAccounts] = await Promise.all([
    db.select().from(goals).where(eq(goals.userId, userId)).execute(),
    db.select({
      id: transactions.id,
      amount: transactions.amount,
      description: transactions.description,
      date: transactions.date,
      type: transactions.type,
      goalId: transactions.goalId,
      destinationGoalId: transactions.destinationGoalId,
      accountId: transactions.accountId,
      destinationAccountId: transactions.destinationAccountId,
      memberId: transactions.memberId,
    }).from(transactions).where(eq(transactions.userId, userId)).execute(),
    getMembers(),
    db.select().from(accounts).where(eq(accounts.userId, userId)).execute(),
  ]);

  const accountBalanceMap = new Map<string, number>();
  for (const t of allUserTransactions) {
    const amt = Number(t.amount) || 0;
    if (t.type === "INCOME" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) + amt);
    } else if (t.type === "EXPENSE" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) - amt);
    } else if (t.type === "DEBT_IN" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) + amt);
    } else if (t.type === "DEBT_OUT" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) - amt);
    } else if (t.type === "TRANSFER") {
      if (t.destinationAccountId) {
        accountBalanceMap.set(t.destinationAccountId, (accountBalanceMap.get(t.destinationAccountId) || 0) + amt);
      }
      if (t.accountId) {
        accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) - amt);
      }
    } else if (t.type === "SAVING" && t.accountId) {
      accountBalanceMap.set(t.accountId, (accountBalanceMap.get(t.accountId) || 0) - amt);
    } else if (t.type === "WITHDRAWAL" && t.destinationAccountId) {
      accountBalanceMap.set(t.destinationAccountId, (accountBalanceMap.get(t.destinationAccountId) || 0) + amt);
    }
  }

  const userAccounts = rawAccounts.map((acc) => ({
    ...acc,
    balance: accountBalanceMap.get(acc.id) || 0,
  }));

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  // 3. Map goals with their specific balances & current-month savings calculated in JS
  const userGoals = goalsData.map(goal => {
      const goalTxs = allUserTransactions
        .filter(t => t.goalId === goal.id || t.destinationGoalId === goal.id);

      const calcDelta = (t: typeof allUserTransactions[number]) => {
          const amount = Number(t.amount);
          if (t.destinationGoalId === goal.id) return amount;
          if (t.goalId === goal.id) {
              if (t.type === 'SAVING') return amount;
              if (t.type === 'WITHDRAWAL') return -amount;
              if (t.type === 'EXPENSE' && !t.accountId) return -amount;
              if (t.type === 'ALLOCATION') {
                  if (t.destinationGoalId) return -amount;
                  return amount;
              }
          }
          return 0;
      };

      const goalBalance = goalTxs.reduce((sum, t) => sum + calcDelta(t), 0);
      const savedThisMonth = Math.max(
        0,
        goalTxs
          .filter(t => {
            const d = new Date(t.date);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
          })
          .reduce((sum, t) => sum + calcDelta(t), 0)
      );

      return {
          ...goal,
          balance: goalBalance,
          savedThisMonth,
      };
  });

  // 4. Calculate Total Savings Pool (SAVING - WITHDRAWAL - EXPENSE_FROM_SAVINGS)
  // TRANSFER is ignored here because it's an internal movement (Total pool doesn't change)
  const totalSavingsPool = allUserTransactions.reduce((sum, t) => {
    const amount = Number(t.amount);
    if (t.type === 'SAVING') return sum + amount;
    if (t.type === 'WITHDRAWAL') return sum - amount;
    if (t.type === 'EXPENSE' && !t.accountId) return sum - amount;
    return sum;
  }, 0);

  // 5. Calculate Unallocated Savings (Total - All Allocated)
  const totalAllocated = userGoals.reduce((sum, g) => sum + g.balance, 0);
  const unallocatedSavings = totalSavingsPool - totalAllocated;

  // 7. Fetch Savings Transaction History
  const history = allUserTransactions
    .filter(t => t.type === 'SAVING' || t.type === 'WITHDRAWAL' || t.type === 'ALLOCATION' || (t.type === 'EXPENSE' && !t.accountId))
    .map(t => {
        const sourceGoal = goalsData.find(g => g.id === t.goalId);
        const destGoal = goalsData.find(g => g.id === t.destinationGoalId);
        const account = userAccounts.find(a => a.id === t.accountId);
        
        // Find member from transaction's memberId or fallback to account's memberId
        const memberId = t.memberId || account?.memberId;
        const member = membersData.find(m => m.id === memberId);
        
        return {
            id: t.id,
            amount: t.amount,
            description: t.description,
            date: t.date,
            type: t.type,
            goalId: t.goalId,
            goalName: sourceGoal?.name || "Tabungan Umum",
            destinationGoalId: t.destinationGoalId,
            destinationGoalName: destGoal?.name || "Tabungan Umum",
            accountId: t.accountId,
            memberName: member?.name
        };
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <SavingsClientPage 
      totalSavingsPool={totalSavingsPool}
      unallocatedSavings={unallocatedSavings}
      goals={userGoals}
      history={history}
      accounts={userAccounts}
      members={membersData}
    />
  );
}
