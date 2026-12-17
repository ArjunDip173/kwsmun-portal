import fs from "node:fs";
import { requireApiAdmin, logAudit } from "@/lib/auth";
import {
  deleteDelegate,
  getDelegate,
  updateDelegate,
  PersonError,
} from "@/lib/delegates";
import { syncStaffAccount } from "@/lib/staff";
import { generateGatePass } from "@/lib/pass";
import { passPath } from "@/lib/paths";
import { getDb } from "@/lib/db";
import { delegateInputSchema } from "@/lib/validation";
import { fail, ok, parseId, readJson } from "@/lib/api";
import type { MealVoucher } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid delegate.");
  const delegate = getDelegate(numeric);
  if (!delegate) return fail("Delegate not found.", 404);
  const db = getDb();
  const meals = db
    .prepare(
      "SELECT * FROM meal_vouchers WHERE delegate_id = ? ORDER BY day_number, meal_type",
    )
    .all(numeric) as MealVoucher[];
  const attendance = db
    .prepare(
      "SELECT * FROM gate_attendance WHERE delegate_id = ? ORDER BY day_number",
    )
    .all(numeric);
  const hostelLogs = db
    .prepare(
      "SELECT * FROM hostel_logs WHERE delegate_id = ? ORDER BY timestamp DESC",
    )
    .all(numeric);
  return ok({ delegate, meals, attendance, hostelLogs });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid delegate.");
  const existing = getDelegate(numeric);
  if (!existing) return fail("Delegate not found.", 404);

  const body = (await readJson(request)) as Record<string, unknown> | null;
  const parsed = delegateInputSchema.safeParse({
    ...existing,
    ...(body && typeof body === "object" ? body : {}),
  });
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid delegate details.");
  }

  // A staff login follows the person, so whoever may change it (or the address
  // its password is emailed to) must be allowed to manage staff accounts.
  if (
    auth.session.role !== "MASTER_ADMIN" &&
    (parsed.data.staff_access !== existing.staff_access ||
      (existing.staff_access && parsed.data.email !== existing.email))
  ) {
    return fail("Only a Master Admin can change a staff login or the email it is sent to.", 403);
  }

  try {
    const delegate = updateDelegate(numeric, parsed.data);
    const staffLogin = syncStaffAccount(delegate);
    let passWarning: string | null = null;
    try {
      await generateGatePass(delegate, true);
    } catch (error) {
      console.error("Pass regeneration failed:", error);
      passWarning =
        "Changes saved, but the PNG gate pass could not be regenerated.";
    }
    logAudit(
      auth.session.adminId,
      "DELEGATE_UPDATE",
      `${delegate.delegate_code} · ${delegate.full_name}`,
    );
    return ok({ delegate, passWarning, staffLogin }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof PersonError) return fail(error.message);
    console.error("Update delegate failed:", error);
    return fail("Could not save the delegate changes.", 500);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid delegate.");
  const delegate = getDelegate(numeric);
  if (!delegate) return fail("Delegate not found.", 404);

  if (delegate.staff_access && auth.session.role !== "MASTER_ADMIN") {
    return fail(`${delegate.full_name} has a staff login, so only a Master Admin can delete them.`, 403);
  }

  // Deleting cascades to attendance, meal and hostel history, so refuse
  // unless the caller explicitly confirms with ?force=true.
  const force = new URL(request.url).searchParams.get("force") === "true";
  if (!force) {
    const db = getDb();
    const count = (sql: string) =>
      (db.prepare(sql).get(numeric) as { c: number }).c;
    const attendance = count(
      "SELECT COUNT(*) AS c FROM gate_attendance WHERE delegate_id = ?",
    );
    const meals = count(
      "SELECT COUNT(*) AS c FROM meal_vouchers WHERE delegate_id = ? AND status = 'REDEEMED'",
    );
    const hostel = count(
      "SELECT COUNT(*) AS c FROM hostel_logs WHERE delegate_id = ?",
    );
    if (attendance + meals + hostel > 0) {
      return fail(
        `${delegate.full_name} has ${attendance} check-in(s), ${meals} redeemed meal(s) and ${hostel} hostel log(s). Deleting will erase that history permanently.`,
        409,
        { requiresForce: true },
      );
    }
  }
  try {
    deleteDelegate(numeric, auth.session.adminId);
    try {
      fs.unlinkSync(passPath(delegate.delegate_code));
    } catch {
      /* pass may not exist */
    }
    logAudit(
      auth.session.adminId,
      "DELEGATE_DELETE",
      `${delegate.delegate_code} · ${delegate.full_name}`,
    );
    return ok({ ok: true });
  } catch (error) {
    console.error("Delete delegate failed:", error);
    return fail("Could not delete the delegate.", 500);
  }
}
