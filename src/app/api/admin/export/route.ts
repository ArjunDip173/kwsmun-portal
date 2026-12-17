import { requireApiAdmin } from "@/lib/auth";
import { searchDelegates } from "@/lib/delegates";
import { getDb } from "@/lib/db";
import { fail } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: unknown) {
  let text = value === null || value === undefined ? "" : String(value);
  // Neutralise spreadsheet formulas (=, +, -, @, tab, CR) in exported cells.
  // Plain phone-style numbers such as "+977 98..." are left untouched.
  if (
    typeof value === "string" &&
    /^[=+\-@\t\r]/.test(text) &&
    !/^[+-]?[\d\s().-]+$/.test(text)
  ) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(headers: string[], rows: unknown[][]) {
  return `${headers.map(csvCell).join(",")}\n${rows
    .map((row) => row.map(csvCell).join(","))
    .join("\n")}\n`;
}

export async function GET(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const type = new URL(request.url).searchParams.get("type") || "delegates";
  if (!["delegates", "attendance", "meals", "rollcall"].includes(type)) {
    return fail("Unknown export type. Use delegates, attendance, meals or rollcall.");
  }
  let csv = "";
  let filename = "KWSMUN7-export.csv";

  if (type === "rollcall") {
    const rows = getDb()
      .prepare(
        `SELECT d.delegate_code, d.full_name, d.committee, d.portfolio, rc.day_number,
          rc.session_no, rc.status, rc.marked_by, rc.updated_at
         FROM committee_rollcall rc JOIN delegates d ON d.id = rc.delegate_id
         ORDER BY d.committee, rc.day_number, rc.session_no, d.portfolio`,
      )
      .all() as Array<Record<string, unknown>>;
    const columns = [
      "delegate_code",
      "full_name",
      "committee",
      "portfolio",
      "day_number",
      "session_no",
      "status",
      "marked_by",
      "updated_at",
    ];
    csv = toCsv(columns, rows.map((row) => columns.map((column) => row[column])));
    filename = "KWSMUN7-rollcall.csv";
  } else if (type === "attendance") {
    const rows = getDb()
      .prepare(
        `SELECT d.delegate_code, d.full_name, d.school, d.committee, ga.day_number,
          ga.checked_in_at, ga.method
         FROM gate_attendance ga JOIN delegates d ON d.id = ga.delegate_id
         ORDER BY ga.day_number ASC, ga.checked_in_at ASC`,
      )
      .all() as Array<Record<string, unknown>>;
    csv = toCsv(
      ["delegate_code", "full_name", "school", "committee", "day_number", "checked_in_at", "method"],
      rows.map((row) => [
        row.delegate_code,
        row.full_name,
        row.school,
        row.committee,
        row.day_number,
        row.checked_in_at,
        row.method,
      ]),
    );
    filename = "KWSMUN7-attendance.csv";
  } else if (type === "meals") {
    const rows = getDb()
      .prepare(
        `SELECT d.delegate_code, d.full_name, d.school, d.package_type, d.dietary,
          mv.day_number, mv.meal_type, mv.status, mv.redeemed_at
         FROM meal_vouchers mv JOIN delegates d ON d.id = mv.delegate_id
         ORDER BY mv.day_number ASC, mv.meal_type ASC, d.delegate_code ASC`,
      )
      .all() as Array<Record<string, unknown>>;
    csv = toCsv(
      ["delegate_code", "full_name", "school", "package_type", "dietary", "day_number", "meal_type", "status", "redeemed_at"],
      rows.map((row) => [
        row.delegate_code,
        row.full_name,
        row.school,
        row.package_type,
        row.dietary,
        row.day_number,
        row.meal_type,
        row.status,
        row.redeemed_at,
      ]),
    );
    filename = "KWSMUN7-meals.csv";
  } else {
    const delegates = searchDelegates({ limit: 2000 });
    csv = toCsv(
      [
        "delegate_code",
        "type",
        "full_name",
        "email",
        "phone",
        "school",
        "committee",
        "portfolio",
        "package_type",
        "dietary",
        "allergy_medical_notes",
        "bus_route",
        "hostel_wing",
        "room_number",
        "guardian_contact",
        "hostel_status",
        "payment_status",
        "payment_note",
        "email_sent",
        "email_sent_at",
        "created_at",
        "staff_access",
      ],
      delegates.map((delegate) => [
        delegate.delegate_code,
        delegate.person_type,
        delegate.full_name,
        delegate.email,
        delegate.phone,
        delegate.school,
        delegate.committee,
        delegate.portfolio,
        delegate.package_type,
        delegate.dietary,
        delegate.allergy_medical_notes,
        delegate.bus_route,
        delegate.hostel_wing,
        delegate.room_number,
        delegate.guardian_contact,
        delegate.hostel_status,
        delegate.payment_status,
        delegate.payment_note,
        delegate.email_sent,
        delegate.email_sent_at,
        delegate.created_at,
        delegate.staff_access,
      ]),
    );
    filename = "KWSMUN7-people.csv";
  }

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
