import { AppLayout } from "@/components/layout/AppLayout";
import { getCachedSession } from "@/lib/session";
import { fetchQuickExpenseContextForUser } from "@/lib/quick-expense";
import { db } from "@/db";
import { user as userTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCachedSession();

  if (!session?.user) {
    redirect("/");
  }

  const [initialQuickExpenseData, [userPref]] = await Promise.all([
    fetchQuickExpenseContextForUser(session.user.id),
    db
      .select({ bottomNavOrder: userTable.bottomNavOrder })
      .from(userTable)
      .where(eq(userTable.id, session.user.id))
      .limit(1)
      .execute(),
  ]);

  let initialBottomNavSlots: string[] | null = null;
  if (userPref?.bottomNavOrder) {
    try {
      const parsed = JSON.parse(userPref.bottomNavOrder);
      if (Array.isArray(parsed)) {
        initialBottomNavSlots = parsed.filter((x): x is string => typeof x === "string");
      }
    } catch {
      initialBottomNavSlots = null;
    }
  }

  return (
    <AppLayout
      user={session.user as any}
      initialQuickExpenseData={initialQuickExpenseData}
      initialBottomNavSlots={initialBottomNavSlots}
    >
      {children}
    </AppLayout>
  );
}
