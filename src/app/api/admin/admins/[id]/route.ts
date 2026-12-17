import {
  logAudit,
  requireApiAdmin,
  revokeAdminSessions,
  startAdminSession,
  updateAdminPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { adminUpdateSchema } from "@/lib/validation";
import { weakPasswordReason } from "@/lib/passwords";
import { fail, ok, parseId, readJson } from "@/lib/api";
import type { Admin, AdminRole, PublicAdmin } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LINKED = "This login belongs to someone in People. Change or remove it there.";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid admin.");
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM admins WHERE id = ?")
    .get(numeric) as
    | {
        id: number;
        username: string;
        role: AdminRole;
        full_name: string;
        scanner_type: string | null;
        person_id: number | null;
      }
    | undefined;
  if (!existing) return fail("Admin not found.", 404);
  if (existing.person_id) return fail(LINKED, 409);

  const parsed = adminUpdateSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid admin details.");
  }
  const data = parsed.data;

  if (data.username) {
    const duplicate = db
      .prepare("SELECT id FROM admins WHERE lower(username) = lower(?) AND id != ?")
      .get(data.username, numeric);
    if (duplicate) return fail("That username is already taken.", 409);
  }

  if (data.password) {
    const weak = weakPasswordReason(data.password, data.username ?? existing.username);
    if (weak) return fail(weak);
  }

  const nextRole = data.role ?? existing.role;
  if (existing.role === "MASTER_ADMIN" && nextRole !== "MASTER_ADMIN") {
    const masters = db
      .prepare("SELECT COUNT(*) AS c FROM admins WHERE role = 'MASTER_ADMIN'")
      .get() as { c: number };
    if (masters.c <= 1) {
      return fail("You cannot demote the only Master Admin.", 409);
    }
  }

  const scannerType =
    nextRole === "SCANNER_ADMIN"
      ? data.scanner_type ?? existing.scanner_type ?? "GATE"
      : null;

  db.prepare(
    `UPDATE admins SET username = ?, full_name = ?, role = ?, scanner_type = ? WHERE id = ?`,
  ).run(
    data.username ?? existing.username,
    data.full_name ?? existing.full_name,
    nextRole,
    scannerType,
    numeric,
  );
  if (data.password) updateAdminPassword(numeric, data.password); // also revokes sessions
  const accessChanged =
    nextRole !== existing.role ||
    scannerType !== existing.scanner_type ||
    (data.username !== undefined && data.username !== existing.username);
  if (accessChanged && !data.password) revokeAdminSessions(numeric);

  // Signing out everyone is intended, but the admin making a change to their
  // own account should stay signed in on this device.
  if (numeric === auth.session.adminId && (data.password || accessChanged)) {
    const fresh = db
      .prepare("SELECT * FROM admins WHERE id = ?")
      .get(numeric) as Admin;
    await startAdminSession(fresh);
  }

  const admin = db
    .prepare(
      "SELECT id, username, full_name, role, scanner_type, created_at FROM admins WHERE id = ?",
    )
    .get(numeric) as PublicAdmin;
  logAudit(
    auth.session.adminId,
    "ADMIN_UPDATE",
    `${admin.username} · ${admin.role}`,
  );
  return ok({ admin });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid admin.");
  if (numeric === auth.session.adminId) {
    return fail("You cannot delete your own account while signed in.", 409);
  }
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM admins WHERE id = ?")
    .get(numeric) as
    | { id: number; username: string; role: AdminRole }
    | undefined;
  if (!existing) return fail("Admin not found.", 404);
  if (db.prepare("SELECT 1 FROM admins WHERE id = ? AND person_id IS NOT NULL").get(numeric)) {
    return fail(LINKED, 409);
  }
  if (existing.role === "MASTER_ADMIN") {
    const masters = db
      .prepare("SELECT COUNT(*) AS c FROM admins WHERE role = 'MASTER_ADMIN'")
      .get() as { c: number };
    if (masters.c <= 1) {
      return fail("You cannot delete the only Master Admin.", 409);
    }
  }
  db.prepare("DELETE FROM admins WHERE id = ?").run(numeric);
  logAudit(
    auth.session.adminId,
    "ADMIN_DELETE",
    `${existing.username} · ${existing.role}`,
  );
  return ok({ ok: true });
}
