import { db } from "@/db";
import { categories, recurringBills, transactions } from "@/db/schema";
import { getCachedSession } from "@/lib/session";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { CategoryManager } from "./CategoryManager";

export default async function CategoriesPage() {
  const session = await getCachedSession();
  if (!session?.user) redirect("/");

  const userId = session.user.id;

  const [userCats, txCounts, billCounts] = await Promise.all([
    db
      .select()
      .from(categories)
      .where(eq(categories.userId, userId))
      .orderBy(categories.name)
      .execute(),
    db
      .select({
        categoryId: transactions.categoryId,
        count: sql<number>`count(*)::int`,
      })
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .groupBy(transactions.categoryId)
      .execute(),
    db
      .select({
        categoryId: recurringBills.categoryId,
        count: sql<number>`count(*)::int`,
      })
      .from(recurringBills)
      .where(eq(recurringBills.userId, userId))
      .groupBy(recurringBills.categoryId)
      .execute(),
  ]);

  const usageMap: Record<string, number> = {};
  for (const row of txCounts) {
    if (row.categoryId) {
      usageMap[row.categoryId] = (usageMap[row.categoryId] || 0) + Number(row.count || 0);
    }
  }
  for (const row of billCounts) {
    if (row.categoryId) {
      usageMap[row.categoryId] = (usageMap[row.categoryId] || 0) + Number(row.count || 0);
    }
  }

  return (
    <CategoryManager initialCategories={userCats} usageMap={usageMap} />
  );
}
