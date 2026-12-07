import { getCachedSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { fetchBudgetOverviewForUser } from "@/app/actions/budget";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { eq } from "drizzle-orm";
import BudgetClientPage from "./BudgetClientPage";
import { getMembers } from "@/app/actions/members";
import { getAccounts } from "@/app/actions/accounts";

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string }>;
}) {
  const session = await getCachedSession();

  if (!session?.user) redirect("/");

  const resolvedSearchParams = await searchParams;
  const now = new Date();
  const currentMonth = (now.getMonth() + 1).toString();
  const currentYear = now.getFullYear().toString();

  const [allCategories, members, accounts] = await Promise.all([
    db.select().from(categories).where(eq(categories.userId, session.user.id)).execute(),
    getMembers(),
    getAccounts()
  ]);

  const memParam = resolvedSearchParams?.member;
  const initialMemberId =
    !memParam || memParam === "all" ? members[0]?.id || "" : memParam;

  const initialOverview = await fetchBudgetOverviewForUser(
    session.user.id,
    currentMonth,
    currentYear,
    initialMemberId || undefined
  );

  return (
    <BudgetClientPage 
      allCategories={allCategories}
      initialMonth={currentMonth}
      initialYear={currentYear}
      members={members}
      accounts={accounts}
      initialOverview={initialOverview}
      initialMemberId={initialMemberId}
    />
  );
}
