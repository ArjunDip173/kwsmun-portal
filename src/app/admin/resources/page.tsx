import { ResourceManager } from "@/components/admin/ResourceManager";
import { requireAdminPage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { Resource } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resources" };

export default async function AdminResourcesPage() {
  await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  const resources = getDb()
    .prepare("SELECT * FROM resources ORDER BY uploaded_at DESC")
    .all() as Resource[];
  return <ResourceManager initial={resources} />;
}
