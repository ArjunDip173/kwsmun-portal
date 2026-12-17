import { CommitteeManager } from "@/components/admin/CommitteeManager";
import { requireAdminPage } from "@/lib/auth";
import { getCommitteesList } from "@/lib/delegates";

export const dynamic = "force-dynamic";
export const metadata = { title: "Committees" };

export default async function AdminCommitteesPage() {
  await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  return <CommitteeManager initialCommittees={getCommitteesList(true)} />;
}
