import { ScheduleManager, type ScheduleRow } from "@/components/admin/ScheduleManager";
import { requireAdminPage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getActiveDay } from "@/lib/settings";
import type { ScheduleEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Schedule" };

export default async function AdminSchedulePage() {
  await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  const events = getDb()
    .prepare("SELECT * FROM schedule_events ORDER BY day_number, start_time")
    .all() as ScheduleEvent[];
  return (
    <ScheduleManager initialEvents={events as ScheduleRow[]} activeDay={getActiveDay()} />
  );
}
