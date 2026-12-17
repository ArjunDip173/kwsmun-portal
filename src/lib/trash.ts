import { getDb } from "./db";
import { ensureCommittee, getDelegate } from "./delegates";
import { syncStaffAccount } from "./staff";
import { TEAM_NAMES, type PersonType } from "./constants";

type Snapshot = {
  delegate: Record<string, unknown>;
  meal_vouchers: Record<string, unknown>[];
  gate_attendance: Record<string, unknown>[];
  hostel_logs: Record<string, unknown>[];
  /** Missing from snapshots taken before roll calls existed. */
  committee_rollcall?: Record<string, unknown>[];
  pin_hash: string | null;
};

function insertRow(table: string, row: Record<string, unknown>) {
  const db = getDb();
  const columns = (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((c) => c.name);
  const keys = Object.keys(row).filter((key) => columns.includes(key));
  db.prepare(
    `INSERT INTO ${table} (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`,
  ).run(...keys.map((key) => row[key]));
}

export function listDeleted() {
  return getDb()
    .prepare(
      `SELECT t.id, t.delegate_code, t.full_name, t.deleted_at, a.full_name AS deleted_by_name
       FROM deleted_delegates t LEFT JOIN admins a ON a.id = t.deleted_by
       WHERE t.restored_at IS NULL ORDER BY t.id DESC LIMIT 200`,
    )
    .all() as Array<{ id: number; delegate_code: string; full_name: string; deleted_at: string; deleted_by_name: string | null }>;
}

export function restoreDelegate(trashId: number): { ok: true; code: string } | { ok: false; error: string } {
  const db = getDb();
  const entry = db
    .prepare("SELECT snapshot FROM deleted_delegates WHERE id = ? AND restored_at IS NULL")
    .get(trashId) as { snapshot: string } | undefined;
  if (!entry) return { ok: false, error: "Nothing to restore." };
  const snap = JSON.parse(entry.snapshot) as Snapshot;
  const code = String(snap.delegate.delegate_code);
  const clash = db
    .prepare("SELECT 1 FROM delegates WHERE id = ? OR delegate_code = ? OR gate_qr_token = ?")
    .get(snap.delegate.id, code, snap.delegate.gate_qr_token);
  if (clash) return { ok: false, error: `${code} cannot be restored: that ID or pass is already in use.` };
  try {
    db.transaction(() => {
      // OC members and volunteers belong to a team, not to a committee.
      if (!TEAM_NAMES[snap.delegate.person_type as PersonType]) {
        ensureCommittee(String(snap.delegate.committee));
      }
      insertRow("delegates", snap.delegate);
      for (const row of snap.meal_vouchers) insertRow("meal_vouchers", row);
      for (const row of snap.gate_attendance) insertRow("gate_attendance", row);
      for (const row of snap.hostel_logs) insertRow("hostel_logs", row);
      for (const row of snap.committee_rollcall ?? []) insertRow("committee_rollcall", row);
      if (snap.pin_hash) {
        db.prepare("INSERT OR REPLACE INTO delegate_credentials (delegate_id, pin_hash, updated_at) VALUES (?, ?, ?)").run(
          snap.delegate.id,
          snap.pin_hash,
          new Date().toISOString(),
        );
      }
      // Their staff login comes back with a new password (send or reset it).
      const restored = getDelegate(Number(snap.delegate.id));
      if (restored) syncStaffAccount(restored);
      db.prepare("UPDATE deleted_delegates SET restored_at = ? WHERE id = ?").run(new Date().toISOString(), trashId);
    })();
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Restore failed." };
  }
  return { ok: true, code };
}
