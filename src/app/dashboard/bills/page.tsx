import { redirect } from "next/navigation";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getCachedSession } from "@/lib/session";
import { getMembers } from "@/app/actions/members";
import { getAccounts } from "@/app/actions/accounts";
import { fetchBillsOverviewForUser } from "@/app/actions/bills";
import BillsClientPage from "./BillsClientPage";

export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string }>;
}) {
  const session = await getCachedSession();
  if (!session?.user) redirect("/");

  const resolvedParams = await searchParams;
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const memParam = resolvedParams?.member;
  const initialMember = memParam || "all";

  const [members, accounts, expenseCategories, initialOverview] = await Promise.all([
    getMembers(),
    getAccounts(),
    db
      .select()
      .from(categories)
      .where(and(eq(categories.userId, session.user.id), eq(categories.type, "EXPENSE")))
      .execute(),
    fetchBillsOverviewForUser(
      session.user.id,
      currentMonth,
      currentYear,
      initialMember
    ),
  ]);

  return (
    <BillsClientPage
      initialOverview={initialOverview}
      initialMonth={currentMonth}
      initialYear={currentYear}
      initialMember={initialMember}
      members={members}
      accounts={accounts}
      categories={expenseCategories}
    />
  );
}
