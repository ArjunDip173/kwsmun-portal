import { SettingsPanel } from "@/components/admin/SettingsPanel";
import { requireAdminPage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { publicSettings } from "@/lib/settings";
import type { PublicAdmin } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings & Admins" };

export default async function SettingsPage() {
  const session = await requireAdminPage(["MASTER_ADMIN"]);
  const admins = getDb()
    .prepare(
      "SELECT id, username, full_name, role, scanner_type, person_id, created_at FROM admins ORDER BY created_at ASC",
    )
    .all() as PublicAdmin[];
  return (
    <SettingsPanel
      initialSettings={publicSettings()}
      initialAdmins={admins}
      currentAdminId={session.adminId}
    />
  );
}
