import { getDb } from "./db";
import { getActiveDay } from "./settings";
import { getCommitteesList } from "./delegates";
import type { AttendanceWithDelegate, Delegate } from "./types";

export function attendanceForDay(day: number): AttendanceWithDelegate[] {
  return getDb()
    .prepare(
      `SELECT ga.*, d.full_name, d.delegate_code, d.school, d.committee,
        d.package_type, d.dietary, d.person_type, d.portfolio
       FROM gate_attendance ga
       JOIN delegates d ON d.id = ga.delegate_id
       WHERE ga.day_number = ?
       ORDER BY ga.checked_in_at DESC`,
    )
    .all(day) as AttendanceWithDelegate[];
}

export type QuorumRow = {
  committee: string;
  total: number;
  present: number;
  absent: number;
  simpleMajority: number;
  twoThirds: number;
  meetsSimple: boolean;
  meetsTwoThirds: boolean;
  percentage: number;
};

export function quorumForDay(day: number): QuorumRow[] {
  const db = getDb();
  const committees = getCommitteesList(false);
  const counts = db
    .prepare(
      "SELECT committee, COUNT(*) AS total FROM delegates WHERE person_type = 'DELEGATE' GROUP BY committee",
    )
    .all() as Array<{ committee: string; total: number }>;
  const present = db
    .prepare(
      `SELECT d.committee, COUNT(*) AS present
       FROM gate_attendance ga
       JOIN delegates d ON d.id = ga.delegate_id
       WHERE ga.day_number = ? AND d.person_type = 'DELEGATE'
       GROUP BY d.committee`,
    )
    .all(day) as Array<{ committee: string; present: number }>;

  const totalMap = new Map(counts.map((row) => [row.committee, row.total]));
  const presentMap = new Map(
    present.map((row) => [row.committee, row.present]),
  );
  const names: string[] = [];
  for (const committee of committees) {
    names.push(committee.name);
    totalMap.set(committee.name, totalMap.get(committee.name) ?? 0);
  }
  for (const row of counts) {
    if (!names.includes(row.committee)) names.push(row.committee);
  }

  return names
    .map((committee) => {
      const total = totalMap.get(committee) ?? 0;
      const presentCount = presentMap.get(committee) ?? 0;
      const simpleMajority = total > 0 ? Math.floor(total / 2) + 1 : 0;
      const twoThirds = total > 0 ? Math.ceil((2 * total) / 3) : 0;
      return {
        committee,
        total,
        present: presentCount,
        absent: Math.max(0, total - presentCount),
        simpleMajority,
        twoThirds,
        meetsSimple: total > 0 && presentCount >= simpleMajority,
        meetsTwoThirds: total > 0 && presentCount >= twoThirds,
        percentage: total > 0 ? Math.round((presentCount / total) * 100) : 0,
      };
    })
    .filter((row) => row.total > 0 || committees.some((c) => c.name === row.committee));
}

export type HostelRow = Delegate & {
  last_log_action: string | null;
  last_log_at: string | null;
};

export function hostelRoster(status?: "IN" | "OUT"): HostelRow[] {
  const db = getDb();
  const clauses = ["d.package_type = 'RESIDENTIAL'"];
  const params: unknown[] = [];
  if (status) {
    clauses.push("d.hostel_status = ?");
    params.push(status);
  }
  return db
    .prepare(
      `SELECT d.*,
        (SELECT hl.action FROM hostel_logs hl WHERE hl.delegate_id = d.id ORDER BY hl.timestamp DESC LIMIT 1) AS last_log_action,
        (SELECT hl.timestamp FROM hostel_logs hl WHERE hl.delegate_id = d.id ORDER BY hl.timestamp DESC LIMIT 1) AS last_log_at
       FROM delegates d
       WHERE ${clauses.join(" AND ")}
       ORDER BY d.hostel_wing ASC, d.room_number ASC`,
    )
    .all(...params) as HostelRow[];
}

export function hostelStats() {
  const db = getDb();
  const total = (
    db
      .prepare(
        "SELECT COUNT(*) AS c FROM delegates WHERE package_type = 'RESIDENTIAL'",
      )
      .get() as { c: number }
  ).c;
  const inside = (
    db
      .prepare(
        "SELECT COUNT(*) AS c FROM delegates WHERE package_type = 'RESIDENTIAL' AND hostel_status = 'IN'",
      )
      .get() as { c: number }
  ).c;
  return { total, inside, outside: total - inside };
}

export function hostelLogs(limit = 30) {
  return getDb()
    .prepare(
      `SELECT hl.*, d.full_name, d.delegate_code, d.room_number, d.hostel_wing
       FROM hostel_logs hl
       JOIN delegates d ON d.id = hl.delegate_id
       ORDER BY hl.timestamp DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: number;
    delegate_id: number;
    action: "ENTRY" | "EXIT";
    timestamp: string;
    scanned_by_admin_id: number | null;
    notes: string;
    full_name: string;
    delegate_code: string;
    room_number: string;
    hostel_wing: string;
  }>;
}

/** Attendance counts are delegates only; email and meal counts cover everyone. */
export function dashboardCounters() {
  const db = getDb();
  const activeDay = getActiveDay();
  const count = (sql: string, ...params: unknown[]) =>
    (db.prepare(sql).get(...params) as { c: number }).c;
  const delegates = count("SELECT COUNT(*) AS c FROM delegates WHERE person_type = 'DELEGATE'");
  const people = count("SELECT COUNT(*) AS c FROM delegates");
  const residential = count(
    "SELECT COUNT(*) AS c FROM delegates WHERE package_type = 'RESIDENTIAL' AND person_type = 'DELEGATE'",
  );
  const presentToday = count(
    `SELECT COUNT(*) AS c FROM gate_attendance ga JOIN delegates d ON d.id = ga.delegate_id
     WHERE ga.day_number = ? AND d.person_type = 'DELEGATE'`,
    activeDay,
  );
  const mealsClaimed = db
    .prepare(
      "SELECT COUNT(*) AS c FROM meal_vouchers WHERE day_number = ? AND status = 'REDEEMED'",
    )
    .get(activeDay) as { c: number };
  const mealsTotal = db
    .prepare("SELECT COUNT(*) AS c FROM meal_vouchers WHERE day_number = ?")
    .get(activeDay) as { c: number };
  const inside = db
    .prepare(
      "SELECT COUNT(*) AS c FROM delegates WHERE package_type = 'RESIDENTIAL' AND hostel_status = 'IN'",
    )
    .get() as { c: number };
  const emailsSent = count("SELECT COUNT(*) AS c FROM delegates WHERE email_sent = 1");
  return {
    activeDay,
    delegates,
    team: people - delegates,
    people,
    residential,
    presentToday,
    absentToday: Math.max(0, delegates - presentToday),
    mealsClaimed: mealsClaimed.c,
    mealsTotal: mealsTotal.c,
    hostelInside: inside.c,
    emailsSent,
    emailsUnsent: Math.max(0, people - emailsSent),
  };
}

export function recentAuditLogs(limit = 15) {
  return getDb()
    .prepare(
      `SELECT al.*, a.full_name AS admin_name, a.role
       FROM audit_logs al
       LEFT JOIN admins a ON a.id = al.admin_id
       ORDER BY al.timestamp DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: number;
    admin_id: number | null;
    action_type: string;
    target_info: string;
    timestamp: string;
    admin_name: string | null;
    role: string | null;
  }>;
}

export function delegateAttendanceDays(delegateId: number): number[] {
  const rows = getDb()
    .prepare(
      "SELECT day_number FROM gate_attendance WHERE delegate_id = ? ORDER BY day_number",
    )
    .all(delegateId) as Array<{ day_number: number }>;
  return rows.map((row) => row.day_number);
}
