import { requireApiAdmin, logAudit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { conferenceDayInfo } from "@/lib/time";
import { scheduleEventSchema } from "@/lib/validation";
import { fail, ok, parseId, readJson } from "@/lib/api";
import type { ScheduleEvent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid event.");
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
        `UPDATE schedule_events SET
          day_number = ?, date_label = ?, start_time = ?, end_time = ?,
          title = ?, location = ?, category = ?, meal_type = ?
         WHERE id = ?`,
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
        numeric,
      );
    if (result.changes === 0) return fail("Event not found.", 404);
    const event = db
      .prepare("SELECT * FROM schedule_events WHERE id = ?")
      .get(numeric) as ScheduleEvent;
    logAudit(
      auth.session.adminId,
      "SCHEDULE_UPDATE",
      `Day ${data.day_number} · ${data.start_time} · ${data.title}`,
    );
    return ok({ event });
  } catch (error) {
    console.error("Update schedule event failed:", error);
    return fail("Could not update the event.", 500);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid event.");
  const db = getDb();
  const event = db
    .prepare("SELECT * FROM schedule_events WHERE id = ?")
    .get(numeric) as ScheduleEvent | undefined;
  if (!event) return fail("Event not found.", 404);
  db.prepare("DELETE FROM schedule_events WHERE id = ?").run(numeric);
  logAudit(
    auth.session.adminId,
    "SCHEDULE_DELETE",
    `Day ${event.day_number} · ${event.title}`,
  );
  return ok({ ok: true });
}
