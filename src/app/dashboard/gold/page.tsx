import { getCachedSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { getMembers } from "@/app/actions/members";
import { getGoldAssets, getGoldFundingContext } from "@/app/actions/gold";
import GoldClientPage from "./GoldClientPage";

export default async function GoldPage() {
  const session = await getCachedSession();

  if (!session?.user) redirect("/");

  const [membersData, initialAssets, fundingContext] = await Promise.all([
    getMembers(),
    getGoldAssets("all"),
    getGoldFundingContext(),
  ]);

  return (
    <GoldClientPage
      initialAssets={initialAssets}
      members={membersData}
      fundingContext={fundingContext}
    />
  );
}
