import { AppLayout } from "@/components/layout/AppLayout";
import { auth } from "@/lib/auth";
import { fetchQuickExpenseContextForUser } from "@/lib/quick-expense";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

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
