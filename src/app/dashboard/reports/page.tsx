import { redirect } from "next/navigation";
import { getCachedSession } from "@/lib/session";
import { getMembers } from "@/app/actions/members";
import { fetchReportOverviewForUser } from "@/app/actions/reports";
import ReportsClientPage from "./ReportsClientPage";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string }>;
}) {
  const session = await getCachedSession();
  if (!session?.user) redirect("/");

  const resolved = await searchParams;
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const initialMember = resolved?.member || "all";

  const [members, initialReport] = await Promise.all([
    getMembers(),
    fetchReportOverviewForUser(
      session.user.id,
      currentMonth,
      currentYear,
      "monthly",
      initialMember
    ),
  ]);

  return (
    <ReportsClientPage
      initialReport={initialReport}
      initialMonth={currentMonth}
      initialYear={currentYear}
      initialMember={initialMember}
      members={members}
    />
  );
}
