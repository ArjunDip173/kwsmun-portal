import { DelegateManager } from "@/components/admin/DelegateManager";
import { requireAdminPage } from "@/lib/auth";
import {
  countDelegates,
  getCommitteesList,
  searchDelegates,
} from "@/lib/delegates";

export const dynamic = "force-dynamic";
export const metadata = { title: "People" };

export default async function DelegatesPage() {
  const session = await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  const delegates = searchDelegates({ limit: 1000 });
  const committees = getCommitteesList(false);
  const counts = countDelegates();
  return (
    <DelegateManager
      initialDelegates={delegates}
      committees={committees}
      initialCounts={counts}
      isMaster={session.role === "MASTER_ADMIN"}
    />
  );
}
