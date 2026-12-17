import { DeskView } from "@/components/admin/DeskView";
import { requireAdminPage } from "@/lib/auth";
import { getActiveDay } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Check-in desk" };

export default async function DeskPage() {
  await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  return <DeskView activeDay={getActiveDay()} />;
}
