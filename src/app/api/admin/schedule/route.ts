import { requireApiAdmin, logAudit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { conferenceDayInfo } from "@/lib/time";
import { scheduleEventSchema } from "@/lib/validation";
import { fail, ok, readJson } from "@/lib/api";
import type { ScheduleEvent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const events = getDb()
    .prepare("SELECT * FROM schedule_events ORDER BY day_number, start_time")
    .all() as ScheduleEvent[];
  return ok({ events }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const parsed = scheduleEventSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid event.");
  }
  const data = parsed.data;
  const label = conferenceDayInfo(data.day_number).label;
  const db = getDb();
  try {
    const result = db
      .prepare(
        `INSERT INTO schedule_events
          (day_number, date_label, start_time, end_time, title, location, category, meal_type, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        data.day_number,
        label,
        data.start_time,
        data.end_time,
        data.title,
        data.location,
        data.category,
        data.meal_type,
        new Date().toISOString(),
      );
    const event = db
      .prepare("SELECT * FROM schedule_events WHERE id = ?")
      .get(Number(result.lastInsertRowid)) as ScheduleEvent;
    logAudit(
      auth.session.adminId,
      "SCHEDULE_CREATE",
      `Day ${data.day_number} · ${data.start_time} · ${data.title}`,
    );
    return ok({ event }, { status: 201 });
  } catch (error) {
    console.error("Create schedule event failed:", error);
    return fail("Could not add the event.", 500);
  }
}
