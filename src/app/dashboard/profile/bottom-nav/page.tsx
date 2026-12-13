import { getCachedSession } from "@/lib/session";
import { db } from "@/db";
import { user as userTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import BottomNavEditorClient from "./BottomNavEditorClient";

export default async function BottomNavSettingsPage() {
  const session = await getCachedSession();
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
    <div className="md:max-w-xl md:mx-auto md:py-4">
      <BottomNavEditorClient initialBottomNavSlots={initialBottomNavSlots} />
    </div>
  );
}
