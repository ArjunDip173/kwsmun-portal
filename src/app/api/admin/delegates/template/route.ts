import { requireApiAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEADERS = [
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
  "staff_access",
];

// One example of each type. For the Executive Board "portfolio" is the position;
// for OC members and volunteers it is their job and "committee" stays empty.
const SAMPLES = [
  [
    "Delegate",
    "Aarav Example",
    "aarav@example.com",
    "+977 9800000000",
    "Kathmandu World School",
    "United Nations Security Council (UNSC)",
    "Nepal",
    "RESIDENTIAL",
    "VEG",
    "No allergies",
    "Route A — Patan",
    "Annapurna Wing",
    "A-101",
    "+977 9800000001",
    "",
  ],
  ["EB", "Bina Example", "bina@example.com", "", "Kathmandu World School", "DISEC", "Chair", "NON_RESIDENTIAL", "VEG", "", "", "", "", "", ""],
  ["OC", "Chirag Example", "chirag@example.com", "", "", "", "Logistics Head", "NON_RESIDENTIAL", "NON_VEG", "", "", "", "", "", "GATE"],
  ["Volunteer", "Diya Example", "diya@example.com", "", "", "", "Runner", "NON_RESIDENTIAL", "VEG", "", "", "", "", "", ""],
];

const line = (values: string[]) => values.map((value) => `"${value.replace(/"/g, '""')}"`).join(",");

export async function GET() {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const csv = `${[HEADERS.join(","), ...SAMPLES.map(line)].join("\n")}\n`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="KWSMUN7-people-import-template.csv"',
      "Cache-Control": "no-store",
    },
  });
}
