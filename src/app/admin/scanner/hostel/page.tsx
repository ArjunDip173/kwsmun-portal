import { HostelScanner } from "@/components/admin/scanner/HostelScanner";
import { requireAdminPage } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hostel Scanner" };

export default async function HostelScannerPage() {
  await requireAdminPage();
  return <HostelScanner />;
}
