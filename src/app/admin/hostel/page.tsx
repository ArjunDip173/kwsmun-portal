import { HostelConsole } from "@/components/admin/HostelConsole";
import { requireAdminPage } from "@/lib/auth";
import { hostelLogs, hostelRoster, hostelStats } from "@/lib/reports";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hostel & Curfew" };

export default async function AdminHostelPage() {
  await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  return (
    <HostelConsole
      initial={{
        roster: hostelRoster(),
        stats: hostelStats(),
        logs: hostelLogs(40),
      }}
    />
  );
}
