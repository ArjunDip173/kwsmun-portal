import { MealsConsole } from "@/components/admin/MealsConsole";
import { requireAdminPage } from "@/lib/auth";
import { getActiveDay } from "@/lib/settings";
import { mealStats, mealsForDay } from "@/lib/meals";

export const dynamic = "force-dynamic";
export const metadata = { title: "Meal Service" };

export default async function AdminMealsPage() {
  await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  const activeDay = getActiveDay();
  return (
    <MealsConsole
      initial={{
        day: activeDay,
        activeDay,
        stats: mealStats(activeDay),
        vouchers: mealsForDay(activeDay),
      }}
    />
  );
}
