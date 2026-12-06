import { AppLayout } from "@/components/layout/AppLayout";
import { getCachedSession } from "@/lib/session";
import { fetchQuickExpenseContextForUser } from "@/lib/quick-expense";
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

  const initialQuickExpenseData = await fetchQuickExpenseContextForUser(
    session.user.id
  );

  return (
    <AppLayout
      user={session.user as any}
      initialQuickExpenseData={initialQuickExpenseData}
    >
      {children}
    </AppLayout>
  );
}
