import { getAuditLogs } from "@/app/actions/audit";
import AuditClientPage from "./AuditClientPage";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const initialData = await getAuditLogs({ page: 1, limit: 20 });

  return <AuditClientPage initialData={initialData} />;
}
