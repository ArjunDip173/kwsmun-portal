import { getDb } from "./db";
import {
  CONFERENCE_DAYS,
  MEAL_LABELS,
  PAYMENT_LABELS,
  PERSON_LABELS,
  PERSON_TYPES,
  ROLL_CALL_LABELS,
} from "./constants";
import { PERSON_ORDER } from "./delegates";
import type { Cell, Sheet } from "./xlsx";

type Row = Record<string, unknown>;

// Nepal is UTC+5:45 all year. Excel has no time zones, so cells hold local time.
const KATHMANDU_OFFSET = 345 * 60_000;

function when(value: unknown): Date | null {
  const text = String(value ?? "");
  if (!text) return null;
  // SQLite's own default timestamps are UTC without saying so.
  const time = Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(text) ? text : `${text.replace(" ", "T")}Z`);
  return Number.isNaN(time) ? null : new Date(time + KATHMANDU_OFFSET);
}

const yesNo = (value: unknown) => (value ? "Yes" : "No");
const lookup = (labels: object, value: unknown) =>
  (labels as Record<string, string>)[String(value)] ?? String(value ?? "");
const words = (value: unknown) => {
  const text = String(value ?? "").toLowerCase().replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * Everything the portal has collected, as readable sheets. Secrets are never
 * included: no PINs, passwords, QR codes or mail settings.
 */
export function eventSheets(): Sheet[] {
  const db = getDb();
  const all = (sql: string) => db.prepare(sql).all() as Row[];

  // One transaction, so every sheet describes the same moment.
  return db.transaction(() => {
    const people = all(`SELECT * FROM delegates d ORDER BY ${PERSON_ORDER("d")}`);
    const attendance = all(
      `SELECT g.*, d.delegate_code, d.full_name, d.person_type, d.committee, d.portfolio, a.full_name AS by_name
       FROM gate_attendance g JOIN delegates d ON d.id = g.delegate_id
       LEFT JOIN admins a ON a.id = g.verified_by_admin_id
       ORDER BY g.day_number, g.checked_in_at`,
    );
    const meals = all(
      `SELECT m.*, d.delegate_code, d.full_name, d.person_type, d.committee, d.dietary, a.full_name AS by_name
       FROM meal_vouchers m JOIN delegates d ON d.id = m.delegate_id
       LEFT JOIN admins a ON a.id = m.scanned_by_admin_id
       ORDER BY m.day_number, CASE m.meal_type WHEN 'BREAKFAST' THEN 1 WHEN 'LUNCH' THEN 2 ELSE 3 END, d.delegate_code`,
    );
    const hostel = all(
      `SELECT h.*, d.delegate_code, d.full_name, d.hostel_wing, d.room_number, a.full_name AS by_name
       FROM hostel_logs h JOIN delegates d ON d.id = h.delegate_id
       LEFT JOIN admins a ON a.id = h.scanned_by_admin_id
       ORDER BY h.timestamp, h.id`,
    );
    const rollCall = all(
      `SELECT r.*, d.delegate_code, d.full_name, d.committee, d.portfolio
       FROM committee_rollcall r JOIN delegates d ON d.id = r.delegate_id
       ORDER BY d.committee, r.day_number, r.session_no, d.portfolio`,
    );
    const redeemed = meals.filter((meal) => meal.status === "REDEEMED");
    const days = CONFERENCE_DAYS.map(({ day }) => day);

    const checkIns = new Map(attendance.map((row) => [`${row.delegate_id}:${row.day_number}`, row.checked_in_at]));
    const tally = (rows: Row[]) => {
      const counts = new Map<unknown, number>();
      for (const row of rows) counts.set(row.delegate_id, (counts.get(row.delegate_id) ?? 0) + 1);
      return counts;
    };
    const mealCount = tally(redeemed);
    const sessionCount = tally(rollCall.filter((row) => row.status !== "ABSENT"));

    const summary: Cell[][] = [["Report made (Nepal time)", when(new Date().toISOString())]];
    for (const type of PERSON_TYPES) {
      summary.push([`People: ${PERSON_LABELS[type]}`, people.filter((p) => p.person_type === type).length]);
    }
    for (const day of days) {
      summary.push([`Day ${day}: checked in at the gate`, attendance.filter((r) => r.day_number === day).length]);
      for (const [type, label] of Object.entries(MEAL_LABELS)) {
        summary.push([
          `Day ${day}: ${label.toLowerCase()} served`,
          redeemed.filter((r) => r.day_number === day && r.meal_type === type).length,
        ]);
      }
    }

    return [
      { name: "Summary", columns: ["What", "Value"], rows: summary },
      {
        name: "People",
        columns: [
          "ID", "Role", "Full name", "Email", "Phone", "School", "Committee or team", "Portfolio or position",
          "Package", "Diet", "Allergy and medical notes", "Bus route", "Hostel wing", "Room", "Guardian contact",
          "Payment", "Payment note", "Staff login", "Welcome email sent", "Email sent at", "Added at",
          "Days present", ...days.map((day) => `Day ${day} check-in`), "Meals taken", "Committee sessions attended",
        ],
        rows: people.map((p) => [
          p.delegate_code as string,
          lookup(PERSON_LABELS, p.person_type),
          p.full_name as string,
          p.email as string,
          p.phone as string,
          p.school as string,
          p.committee as string,
          p.portfolio as string,
          words(p.package_type),
          words(p.dietary),
          p.allergy_medical_notes as string,
          p.bus_route as string,
          p.hostel_wing as string,
          p.room_number as string,
          p.guardian_contact as string,
          lookup(PAYMENT_LABELS, p.payment_status),
          p.payment_note as string,
          words(p.staff_access),
          yesNo(p.email_sent),
          when(p.email_sent_at),
          when(p.created_at),
          days.filter((day) => checkIns.has(`${p.id}:${day}`)).length,
          ...days.map((day) => when(checkIns.get(`${p.id}:${day}`))),
          mealCount.get(p.id) ?? 0,
          sessionCount.get(p.id) ?? 0,
        ]),
      },
      {
        name: "Gate check-ins",
        columns: ["Day", "Time", "ID", "Name", "Role", "Committee or team", "Portfolio", "How", "Checked in by"],
        rows: attendance.map((r) => [
          r.day_number as number, when(r.checked_in_at), r.delegate_code as string, r.full_name as string,
          lookup(PERSON_LABELS, r.person_type), r.committee as string, r.portfolio as string,
          r.method === "MANUAL" ? "Manual" : "QR scan", r.by_name as string,
        ]),
      },
      {
        name: "Meals",
        columns: ["Day", "Meal", "ID", "Name", "Role", "Committee or team", "Diet", "Taken", "Taken at", "Served by"],
        rows: meals.map((r) => [
          r.day_number as number, lookup(MEAL_LABELS, r.meal_type), r.delegate_code as string, r.full_name as string,
          lookup(PERSON_LABELS, r.person_type), r.committee as string, words(r.dietary),
          yesNo(r.status === "REDEEMED"), when(r.redeemed_at), r.by_name as string,
        ]),
      },
      {
        name: "Hostel log",
        columns: ["Time", "In or out", "ID", "Name", "Wing", "Room", "Scanned by", "Notes"],
        rows: hostel.map((r) => [
          when(r.timestamp), r.action === "ENTRY" ? "In" : "Out", r.delegate_code as string, r.full_name as string,
          r.hostel_wing as string, r.room_number as string, r.by_name as string, r.notes as string,
        ]),
      },
      {
        name: "Roll call",
        columns: ["Committee", "Day", "Session", "ID", "Name", "Portfolio", "Status", "Marked by", "Marked at"],
        rows: rollCall.map((r) => [
          r.committee as string, r.day_number as number, r.session_no as number, r.delegate_code as string,
          r.full_name as string, r.portfolio as string, lookup(ROLL_CALL_LABELS, r.status),
          r.marked_by as string, when(r.updated_at),
        ]),
      },
      {
        name: "Committees",
        columns: ["Committee", "Active", "Delegates", "Executive Board", "Latest notice", "Notice by", "Notice at"],
        rows: all("SELECT * FROM committees ORDER BY sort_order, name").map((c) => {
          const members = people.filter((p) => p.committee === c.name);
          return [
            c.name as string, yesNo(c.is_active),
            members.filter((p) => p.person_type === "DELEGATE").length,
            members.filter((p) => p.person_type === "EB").map((p) => `${p.full_name} (${p.portfolio})`).join(", "),
            c.notice as string, c.notice_by as string, when(c.notice_at),
          ];
        }),
      },
      {
        name: "Schedule",
        columns: ["Day", "Date", "Start", "End", "Event", "Location", "Category"],
        rows: all("SELECT * FROM schedule_events ORDER BY day_number, start_time").map((e) => [
          e.day_number as number, e.date_label as string, e.start_time as string, e.end_time as string,
          e.title as string, e.location as string, words(e.category),
        ]),
      },
      {
        name: "Files",
        columns: ["Title", "Description", "Category", "File name", "Size in KB", "Uploaded by", "Uploaded at"],
        rows: all("SELECT * FROM resources ORDER BY uploaded_at").map((f) => [
          f.title as string, f.description as string, words(f.category), f.file_name as string,
          Math.round(Number(f.size_bytes) / 1024), f.uploaded_by as string, when(f.uploaded_at),
        ]),
      },
      {
        name: "Emergency notice",
        columns: ["Showing", "Message", "Changed by", "Changed at"],
        rows: all("SELECT * FROM announcements").map((a) => [
          yesNo(a.is_active), a.message as string, a.updated_by as string, when(a.updated_at),
        ]),
      },
      {
        name: "Staff accounts",
        columns: ["Name", "Username", "Role", "Station", "Added at"],
        rows: all("SELECT full_name, username, role, scanner_type, created_at FROM admins ORDER BY role, full_name").map(
          (a) => [a.full_name as string, a.username as string, words(a.role), words(a.scanner_type), when(a.created_at)],
        ),
      },
      {
        name: "Deleted people",
        columns: ["ID", "Name", "Deleted at", "Deleted by", "Restored at"],
        rows: all(
          `SELECT x.delegate_code, x.full_name, x.deleted_at, x.restored_at, a.full_name AS by_name
           FROM deleted_delegates x LEFT JOIN admins a ON a.id = x.deleted_by ORDER BY x.id`,
        ).map((x) => [
          x.delegate_code as string, x.full_name as string, when(x.deleted_at), x.by_name as string, when(x.restored_at),
        ]),
      },
      {
        name: "Activity log",
        columns: ["Time", "Who", "Action", "Details"],
        rows: all(
          `SELECT l.*, a.full_name AS by_name FROM audit_logs l
           LEFT JOIN admins a ON a.id = l.admin_id ORDER BY l.id`,
        ).map((l) => [when(l.timestamp), l.by_name as string, words(l.action_type), l.target_info as string]),
      },
    ] satisfies Sheet[];
  })();
}
