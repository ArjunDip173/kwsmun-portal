import { MealScanner } from "@/components/admin/scanner/MealScanner";
import { requireAdminPage } from "@/lib/auth";
import { getActiveDay } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Meal Scanner" };

export default async function MealScannerPage() {
  await requireAdminPage();
  return <MealScanner activeDay={getActiveDay()} />;
}
