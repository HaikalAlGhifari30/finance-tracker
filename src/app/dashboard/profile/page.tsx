import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import ProfileContent from "./ProfileContent";

export default async function ProfilePage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) redirect("/");

  return (
    <div className="md:max-w-xl md:mx-auto md:py-8">
      <ProfileContent user={session.user} />
    </div>
  );
}
