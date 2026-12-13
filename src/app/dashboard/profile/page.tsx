import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { user as userTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import ProfileContent from "./ProfileContent";

export default async function ProfilePage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) redirect("/");

  const [userPref] = await db
    .select({ bottomNavOrder: userTable.bottomNavOrder })
    .from(userTable)
    .where(eq(userTable.id, session.user.id))
    .limit(1)
    .execute();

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
    <div className="md:max-w-xl md:mx-auto md:py-8">
      <ProfileContent
        user={session.user}
        initialBottomNavSlots={initialBottomNavSlots}
      />
    </div>
  );
}
