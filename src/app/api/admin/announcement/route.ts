import { requireApiAdmin, logAudit } from "@/lib/auth";
import { getAnnouncement } from "@/lib/settings";
import { getDb } from "@/lib/db";
import { announcementSchema } from "@/lib/validation";
import { fail, ok, readJson } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAdmin();
  if (!auth.ok) return auth.response;
  return ok(
    { announcement: getAnnouncement() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const parsed = announcementSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid announcement.");
  }
  if (parsed.data.is_active && !parsed.data.message.trim()) {
    return fail("Write a notice before turning the emergency banner on.");
  }
  const db = getDb();
  db.prepare(
    `UPDATE announcements SET is_active = ?, message = ?, updated_at = ?, updated_by = ? WHERE id = 1`,
  ).run(
    parsed.data.is_active ? 1 : 0,
    parsed.data.message.trim(),
    new Date().toISOString(),
    auth.session.name,
  );
  const announcement = getAnnouncement();
  logAudit(
    auth.session.adminId,
    "ANNOUNCEMENT_UPDATE",
    parsed.data.is_active ? "Emergency banner ON" : "Emergency banner OFF",
  );
  return ok({ announcement });
}
