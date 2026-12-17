import { getDb } from "./db";
import { logAudit } from "./auth";

/** A scan can only be reversed for a short time, so history stays trustworthy. */
export const UNDO_WINDOW_MS = 15 * 60 * 1000;

export type UndoRequest =
  | { kind: "GATE"; delegateId: number; dayNumber: number }
  | { kind: "MEAL"; delegateId: number; dayNumber: number; mealType: string }
  | { kind: "HOSTEL"; delegateId: number };

export type UndoResult = { ok: true; message: string } | { ok: false; error: string };

function recent(timestamp: string | null | undefined) {
  if (!timestamp) return false;
  // SQLite datetime('now') values are UTC without a zone marker.
  const value = /[zZ]|[+-]\d\d:?\d\d$/.test(timestamp) ? timestamp : `${timestamp.replace(" ", "T")}Z`;
  return Date.now() - new Date(value).getTime() <= UNDO_WINDOW_MS;
}

export function undoScan(request: UndoRequest, adminId: number): UndoResult {
  const db = getDb();
  const code = (
    db.prepare("SELECT delegate_code FROM delegates WHERE id = ?").get(request.delegateId) as
      | { delegate_code: string }
      | undefined
  )?.delegate_code;
  if (!code) return { ok: false, error: "Delegate not found." };

  const run = db.transaction((): UndoResult => {
    if (request.kind === "GATE") {
      const row = db
        .prepare("SELECT id, checked_in_at FROM gate_attendance WHERE delegate_id = ? AND day_number = ?")
        .get(request.delegateId, request.dayNumber) as { id: number; checked_in_at: string } | undefined;
      if (!row) return { ok: false, error: "No check-in to undo." };
      if (!recent(row.checked_in_at)) return { ok: false, error: "Too late to undo (15 minute limit)." };
      db.prepare("DELETE FROM gate_attendance WHERE id = ?").run(row.id);
      return { ok: true, message: `Check-in undone for ${code}.` };
    }
    if (request.kind === "MEAL") {
      const row = db
        .prepare(
          "SELECT id, redeemed_at FROM meal_vouchers WHERE delegate_id = ? AND day_number = ? AND meal_type = ? AND status = 'REDEEMED'",
        )
        .get(request.delegateId, request.dayNumber, request.mealType) as
        | { id: number; redeemed_at: string }
        | undefined;
      if (!row) return { ok: false, error: "That meal is not marked as served." };
      if (!recent(row.redeemed_at)) return { ok: false, error: "Too late to undo (15 minute limit)." };
      db.prepare(
        "UPDATE meal_vouchers SET status = 'AVAILABLE', redeemed_at = NULL, scanned_by_admin_id = NULL WHERE id = ?",
      ).run(row.id);
      return { ok: true, message: `Meal reopened for ${code}.` };
    }
    const last = db
      .prepare("SELECT id, action, timestamp FROM hostel_logs WHERE delegate_id = ? ORDER BY id DESC LIMIT 1")
      .get(request.delegateId) as { id: number; action: "ENTRY" | "EXIT"; timestamp: string } | undefined;
    if (!last) return { ok: false, error: "No hostel movement to undo." };
    if (!recent(last.timestamp)) return { ok: false, error: "Too late to undo (15 minute limit)." };
    db.prepare("DELETE FROM hostel_logs WHERE id = ?").run(last.id);
    const before = db
      .prepare("SELECT timestamp FROM hostel_logs WHERE delegate_id = ? ORDER BY id DESC LIMIT 1")
      .get(request.delegateId) as { timestamp: string } | undefined;
    db.prepare("UPDATE delegates SET hostel_status = ?, last_hostel_action_at = ? WHERE id = ?").run(
      last.action === "ENTRY" ? "OUT" : "IN",
      before?.timestamp ?? null,
      request.delegateId,
    );
    return { ok: true, message: `Hostel ${last.action.toLowerCase()} undone for ${code}.` };
  });

  const result = run();
  if (result.ok) {
    logAudit(adminId, "SCAN_UNDO", `${request.kind} · ${code}${"dayNumber" in request ? ` · Day ${request.dayNumber}` : ""}${"mealType" in request ? ` · ${request.mealType}` : ""}`);
  }
  return result;
}
