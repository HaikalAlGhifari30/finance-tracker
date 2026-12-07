import { redirect } from "next/navigation";
import { getCachedSession } from "@/lib/session";
import { getMembers } from "@/app/actions/members";
import { getAccounts } from "@/app/actions/accounts";
import { fetchDebtsOverviewForUser } from "@/app/actions/debts";
import DebtsClientPage from "./DebtsClientPage";

export default async function DebtsPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string }>;
}) {
  const session = await getCachedSession();
  if (!session?.user) redirect("/");

  const resolved = await searchParams;
  const initialMember = resolved?.member || "all";

  const [members, accounts, initialOverview] = await Promise.all([
    getMembers(),
    getAccounts(),
    fetchDebtsOverviewForUser(session.user.id, initialMember),
  ]);

  return (
    <DebtsClientPage
      initialOverview={initialOverview}
      initialMember={initialMember}
      members={members}
      accounts={accounts}
    />
  );
}
