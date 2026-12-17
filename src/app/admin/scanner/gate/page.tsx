import { GateScanner } from "@/components/admin/scanner/GateScanner";
import { requireAdminPage } from "@/lib/auth";
import { getActiveDay } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Gate Scanner" };

export default async function GateScannerPage() {
  await requireAdminPage();
  return <GateScanner activeDay={getActiveDay()} />;
}
