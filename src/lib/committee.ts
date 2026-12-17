import { getDb } from "./db";
import { getDelegate } from "./delegates";
import type { RollCallStatus } from "./constants";
import type { Delegate } from "./types";

/** What the Executive Board runs for its own committee: roll call and a notice. */

export type CommitteeMember = {
  id: number;
  delegate_code: string;
  full_name: string;
  school: string;
  portfolio: string;
  /** Set once their pass has been scanned at the gate that day. */
  checked_in_at: string | null;
  status: RollCallStatus | null;
};

export type RollCallSummary = {
  committee: string;
  day_number: number;
  session_no: number;
  present: number;
  voting: number;
  absent: number;
  total: number;
  marked_by: string;
  updated_at: string;
};

/** The signed-in person, if they sit on an Executive Board. */
export function boardMember(personId: number): Delegate | null {
  const person = getDelegate(personId);
  return person?.person_type === "EB" ? person : null;
}

// Names, school and portfolio only: contacts and medical notes stay with the Secretariat.
export function committeeMembers(committee: string, day: number, session: number): CommitteeMember[] {
  return getDb()
    .prepare(
      `SELECT d.id, d.delegate_code, d.full_name, d.school, d.portfolio,
         ga.checked_in_at, rc.status
       FROM delegates d
       LEFT JOIN gate_attendance ga ON ga.delegate_id = d.id AND ga.day_number = ?
       LEFT JOIN committee_rollcall rc
         ON rc.delegate_id = d.id AND rc.day_number = ? AND rc.session_no = ?
       WHERE d.committee = ? AND d.person_type = 'DELEGATE'
       ORDER BY d.portfolio COLLATE NOCASE, d.full_name COLLATE NOCASE`,
    )
    .all(day, day, session, committee) as CommitteeMember[];
}

/** Saves marks for delegates of this committee only; anyone else is ignored. */
export function markRollCall(
  committee: string,
  day: number,
  session: number,
  marks: Array<{ delegateId: number; status: RollCallStatus }>,
  markedBy: string,
): number {
  const db = getDb();
  const member = db.prepare(
    "SELECT 1 FROM delegates WHERE id = ? AND committee = ? AND person_type = 'DELEGATE'",
  );
  const save = db.prepare(
    `INSERT INTO committee_rollcall (delegate_id, day_number, session_no, status, marked_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(delegate_id, day_number, session_no)
     DO UPDATE SET status = excluded.status, marked_by = excluded.marked_by, updated_at = excluded.updated_at`,
  );
  const now = new Date().toISOString();
  return db.transaction(() => {
    let saved = 0;
    for (const mark of marks) {
      if (!member.get(mark.delegateId, committee)) continue;
      save.run(mark.delegateId, day, session, mark.status, markedBy, now);
      saved += 1;
    }
    return saved;
  })();
}

export function committeeNotice(committee: string): { notice: string; notice_by: string; notice_at: string | null } | null {
  const row = getDb()
    .prepare("SELECT notice, notice_by, notice_at FROM committees WHERE name = ?")
    .get(committee) as { notice: string; notice_by: string; notice_at: string | null } | undefined;
  return row?.notice ? row : null;
}

export function setCommitteeNotice(committee: string, notice: string, by: string) {
  getDb()
    .prepare("UPDATE committees SET notice = ?, notice_by = ?, notice_at = ? WHERE name = ?")
    .run(notice, notice ? by : "", notice ? new Date().toISOString() : null, committee);
}

/** Every roll call taken on a day, for the Secretariat. */
export function rollCallSummaries(day: number): RollCallSummary[] {
  return getDb()
    .prepare(
      `SELECT d.committee, rc.day_number, rc.session_no,
         SUM(rc.status = 'PRESENT') AS present,
         SUM(rc.status = 'PRESENT_VOTING') AS voting,
         SUM(rc.status = 'ABSENT') AS absent,
         COUNT(*) AS total,
         MAX(rc.marked_by) AS marked_by,
         MAX(rc.updated_at) AS updated_at
       FROM committee_rollcall rc
       JOIN delegates d ON d.id = rc.delegate_id
       WHERE rc.day_number = ? AND d.person_type = 'DELEGATE'
       GROUP BY d.committee, rc.session_no
       ORDER BY d.committee, rc.session_no`,
    )
    .all(day) as RollCallSummary[];
}
