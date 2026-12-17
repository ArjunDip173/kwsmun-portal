import type Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { DEFAULT_SETTINGS } from "./schema";
import {
  encryptSecret,
  generateGateToken,
  generatePin,
  generateToken,
  hashPassword,
} from "./crypto";
import { DATA_ROOT, RESOURCES_DIR } from "./paths";
import {
  DEFAULT_COMMITTEES,
  type DietaryType,
  type PackageType,
} from "./constants";

type SeedDelegate = {
  name: string;
  email: string;
  phone: string;
  school: string;
  committee: string;
  portfolio: string;
  packageType: PackageType;
  dietary: DietaryType;
  allergy?: string;
  busRoute?: string;
};

/**
 * The delegate list holds names, emails and phone numbers, so it is not part of
 * the source code: it is read from data/seed/roster.json (never committed) on
 * the very first start of an empty database. Without that file the portal starts
 * with no delegates and they are added by CSV import.
 */
function loadSeedDelegates(): SeedDelegate[] {
  const file = path.join(DATA_ROOT, "seed", "roster.json");
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, "utf8")) as SeedDelegate[];
}

type SeedEvent = {
  day: number;
  start: string;
  end: string;
  title: string;
  location: string;
  category: "COMMITTEE" | "MEAL" | "SOCIAL" | "CEREMONY";
  meal: "NONE" | "BREAKFAST" | "LUNCH" | "DINNER";
};

const SEED_SCHEDULE: SeedEvent[] = [
  // Day 1 — December 18, 2026 (Dress Code: Cultural Attire)
  { day: 1, start: "08:00", end: "09:00", title: "Delegate Arrival, Registration & Breakfast", location: "Main Gate & Dining Hall", category: "MEAL", meal: "BREAKFAST" },
  { day: 1, start: "09:00", end: "10:45", title: "Opening Ceremony", location: "Main Auditorium", category: "CEREMONY", meal: "NONE" },
  { day: 1, start: "10:45", end: "11:00", title: "Transition", location: "Academic Block", category: "CEREMONY", meal: "NONE" },
  { day: 1, start: "11:00", end: "12:00", title: "Introduction, Briefing & Committee Session I", location: "All Committee Rooms", category: "COMMITTEE", meal: "NONE" },
  { day: 1, start: "12:00", end: "13:00", title: "Lunch Break", location: "Dining Hall", category: "MEAL", meal: "LUNCH" },
  { day: 1, start: "13:00", end: "15:30", title: "Committee Session II", location: "All Committee Rooms", category: "COMMITTEE", meal: "NONE" },
  { day: 1, start: "15:30", end: "16:00", title: "Snacks / Refreshments", location: "Dining Hall & Courtyard", category: "SOCIAL", meal: "NONE" },
  { day: 1, start: "16:00", end: "17:05", title: "Musical Night", location: "Main Auditorium", category: "SOCIAL", meal: "NONE" },
  { day: 1, start: "17:05", end: "17:15", title: "Departure", location: "Main Gate", category: "CEREMONY", meal: "NONE" },
  { day: 1, start: "18:00", end: "19:00", title: "Dinner (Residential)", location: "Dining Hall", category: "MEAL", meal: "DINNER" },

  // Day 2 — December 19, 2026 (Dress Code: Semi-Formal Attire)
  { day: 2, start: "08:30", end: "09:00", title: "Delegate Arrival, Registration & Breakfast", location: "Main Gate & Dining Hall", category: "MEAL", meal: "BREAKFAST" },
  { day: 2, start: "09:00", end: "11:00", title: "Committee Session III", location: "All Committee Rooms", category: "COMMITTEE", meal: "NONE" },
  { day: 2, start: "11:00", end: "12:00", title: "Committee Session IV", location: "All Committee Rooms", category: "COMMITTEE", meal: "NONE" },
  { day: 2, start: "12:00", end: "13:00", title: "Lunch Break", location: "Dining Hall", category: "MEAL", meal: "LUNCH" },
  { day: 2, start: "13:00", end: "15:00", title: "Committee Session V", location: "All Committee Rooms", category: "COMMITTEE", meal: "NONE" },
  { day: 2, start: "15:00", end: "15:20", title: "Transition / Refreshments", location: "Dining Hall & Courtyard", category: "SOCIAL", meal: "NONE" },
  { day: 2, start: "15:20", end: "17:05", title: "Artist Event / Day 2 Socials", location: "Main Auditorium", category: "SOCIAL", meal: "NONE" },
  { day: 2, start: "17:05", end: "17:15", title: "Departure", location: "Main Gate", category: "CEREMONY", meal: "NONE" },
  { day: 2, start: "18:00", end: "19:00", title: "Dinner (Residential)", location: "Dining Hall", category: "MEAL", meal: "DINNER" },

  // Day 3 — December 20, 2026 (Dress Code: Formal Attire)
  { day: 3, start: "08:30", end: "09:00", title: "Delegate Arrival, Registration & Breakfast", location: "Main Gate & Dining Hall", category: "MEAL", meal: "BREAKFAST" },
  { day: 3, start: "09:00", end: "11:00", title: "Committee Session VI", location: "All Committee Rooms", category: "COMMITTEE", meal: "NONE" },
  { day: 3, start: "11:00", end: "12:00", title: "Committee Session VII", location: "All Committee Rooms", category: "COMMITTEE", meal: "NONE" },
  { day: 3, start: "12:00", end: "13:00", title: "Lunch Break", location: "Dining Hall", category: "MEAL", meal: "LUNCH" },
  { day: 3, start: "13:00", end: "14:00", title: "Committee Session", location: "All Committee Rooms", category: "COMMITTEE", meal: "NONE" },
  { day: 3, start: "14:15", end: "15:45", title: "Committee Session VIII", location: "All Committee Rooms", category: "COMMITTEE", meal: "NONE" },
  { day: 3, start: "15:45", end: "16:15", title: "Snacks / Refreshments", location: "Dining Hall & Courtyard", category: "SOCIAL", meal: "NONE" },
  { day: 3, start: "16:15", end: "17:15", title: "Masquerade Ball", location: "Main Auditorium & Courtyard", category: "SOCIAL", meal: "NONE" },
  { day: 3, start: "17:15", end: "17:30", title: "Departure", location: "Main Gate", category: "CEREMONY", meal: "NONE" },
];

/**
 * Idempotent seed: only inserts rows when a table is empty, so code updates and
 * restarts never overwrite event data stored in ./data.
 */
export function seedDatabase(db: Database.Database) {
  const nowIso = new Date().toISOString();

  // Settings defaults (never overwrite existing keys).
  const insertSetting = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
  );
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    const stored =
      key === "smtp_pass" && process.env.SMTP_PASS
        ? encryptSecret(process.env.SMTP_PASS)
        : value;
    insertSetting.run(key, stored, nowIso);
  }

  // Committees
  const committeeCount = (
    db.prepare("SELECT COUNT(*) AS c FROM committees").get() as { c: number }
  ).c;
  if (committeeCount === 0) {
    const insert = db.prepare(
      "INSERT INTO committees (name, sort_order) VALUES (?, ?)",
    );
    DEFAULT_COMMITTEES.forEach((name, index) => insert.run(name, index + 1));
  }

  db.prepare(
    "INSERT OR IGNORE INTO committees (name, sort_order, is_active) VALUES ('Unassigned', ?, 0)",
  ).run(DEFAULT_COMMITTEES.length + 1);

  // Announcement row
  db.prepare(
    `INSERT OR IGNORE INTO announcements (id, is_active, message, updated_at, updated_by)
     VALUES (1, 0, ?, ?, 'System')`,
  ).run(
    "Day 1 begins at 8:00 AM (Cultural Attire). Please carry your gate pass.",
    nowIso,
  );

  // Master admin from .env
  const adminCount = (
    db.prepare("SELECT COUNT(*) AS c FROM admins").get() as { c: number }
  ).c;
  if (adminCount === 0) {
    const username = process.env.MASTER_ADMIN_USER || "master";
    const password = process.env.MASTER_ADMIN_PASS || "kwsmun7master";
    const fullName =
      process.env.MASTER_ADMIN_NAME || "KWSMUN 7.0 Master Admin";
    db.prepare(
      `INSERT INTO admins (username, password_hash, full_name, role)
       VALUES (?, ?, ?, 'MASTER_ADMIN')`,
    ).run(username, hashPassword(password), fullName);
  }

  // Schedule
  const scheduleCount = (
    db.prepare("SELECT COUNT(*) AS c FROM schedule_events").get() as {
      c: number;
    }
  ).c;
  if (scheduleCount === 0) {
    const insert = db.prepare(
      `INSERT INTO schedule_events
        (day_number, date_label, start_time, end_time, title, location, category, meal_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const labels: Record<number, string> = {
      1: "Dec 18",
      2: "Dec 19",
      3: "Dec 20",
    };
    for (const event of SEED_SCHEDULE) {
      insert.run(
        event.day,
        labels[event.day],
        event.start,
        event.end,
        event.title,
        event.location,
        event.category,
        event.meal,
        nowIso,
      );
    }
  }

  // Registered delegates
  const delegateCount = (
    db.prepare("SELECT COUNT(*) AS c FROM delegates").get() as { c: number }
  ).c;
  const seedSamples = process.env.SEED_SAMPLE_DATA !== "false";
  if (delegateCount === 0 && seedSamples) {
    const insertDelegate = db.prepare(
      `INSERT INTO delegates
        (delegate_code, full_name, email, phone, school, committee, portfolio,
         package_type, dietary, allergy_medical_notes, bus_route, hostel_wing,
         room_number, guardian_contact, hostel_status, login_pin, gate_qr_token,
         created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', '', 'OUT', ?, ?, ?, ?)`,
    );

    const insertMeal = db.prepare(
      `INSERT INTO meal_vouchers (delegate_id, day_number, meal_type, qr_token)
       VALUES (?, ?, ?, ?)`,
    );

    loadSeedDelegates().forEach((delegate, index) => {
      const code = `KWSM7-${String(index + 1).padStart(3, "0")}`;
      const result = insertDelegate.run(
        code,
        delegate.name,
        delegate.email,
        delegate.phone,
        delegate.school,
        delegate.committee,
        delegate.portfolio,
        delegate.packageType,
        delegate.dietary,
        delegate.allergy || "",
        delegate.busRoute || "",
        generatePin(6),
        generateGateToken(),
        nowIso,
        nowIso,
      );
      const delegateId = Number(result.lastInsertRowid);
      const meals =
        delegate.packageType === "RESIDENTIAL"
          ? (["BREAKFAST", "LUNCH", "DINNER"] as const)
          : (["BREAKFAST", "LUNCH"] as const);
      for (const day of [1, 2, 3]) {
        for (const meal of meals) {
          insertMeal.run(delegateId, day, meal, generateToken(18));
        }
      }
    });

    seedResources(db, nowIso);
  }
}

function seedResources(db: Database.Database, nowIso: string) {
  try {
    fs.mkdirSync(RESOURCES_DIR, { recursive: true });
    // The real handbook PDF has replaced these placeholder samples; do not
    // re-create them (or re-insert broken rows) when the PDF is present.
    if (fs.existsSync(`${RESOURCES_DIR}/kwsmun-2026-delegate-handbook.pdf`)) {
      const exists = db
        .prepare("SELECT 1 FROM resources WHERE stored_name = ?")
        .get("kwsmun-2026-delegate-handbook.pdf");
      if (!exists) {
        db.prepare(
          `INSERT INTO resources (title, description, category, file_name, stored_name, mime_type, size_bytes, uploaded_at, uploaded_by)
           VALUES (?, ?, 'HANDBOOK', ?, ?, 'application/pdf', ?, ?, 'System')`,
        ).run(
          "KWS MUN 2026 — Official Delegate Handbook",
          "Conference schedule, dress code, code of conduct, preparation guide, awards and Secretariat contacts.",
          "KWSMUN-2026-Delegate-Handbook.pdf",
          "kwsmun-2026-delegate-handbook.pdf",
          fs.statSync(`${RESOURCES_DIR}/kwsmun-2026-delegate-handbook.pdf`).size,
          nowIso,
        );
      }
      return;
    }
    const samples = [
      {
        title: "KWS MUN 2026 — Official Delegate Handbook Summary",
        description:
          "Dress code, code of conduct, awards criteria, and Secretariat contacts.",
        category: "HANDBOOK",
        fileName: "KWSMUN-2026-Delegate-Handbook-Summary.txt",
        storedName: "kwsmun-2026-handbook-summary.txt",
        content:
          "KWS MUN 2026 — OFFICIAL DELEGATE HANDBOOK SUMMARY\n" +
          "Dates: December 18–20, 2026 | Venue: Kathmandu World School, Nepal\n" +
          "Official Language: English | Eligible Participants: Grade 7 – Bachelor 2nd Year\n\n" +
          "DRESS CODE\n" +
          "• Day 1 (Dec 18): Cultural Attire\n" +
          "• Day 2 (Dec 19): Semi-Formal Attire\n" +
          "• Day 3 (Dec 20): Formal Attire\n" +
          "• General: Clothing must be respectful, non-revealing, and below knee length.\n\n" +
          "COMMITTEES (8)\n" +
          "DISEC | UNW | UNEP | UNSC | SOCHUM | UNHRC | UNICEF | IP\n\n" +
          "AWARDS & RECOGNITION\n" +
          "Best Delegate | Outstanding Delegate | Best Position Paper | Honourable Mention | Verbal Mention\n\n" +
          "IMPORTANT CONTACTS\n" +
          "• Official Email: mun@kws.edu.np\n",
      },
      {
        title: "Rules of Procedure — Quick Reference",
        description:
          "A short summary of motions, points and speaking formalities for delegates.",
        category: "DOCUMENT",
        fileName: "KWSMUN7-RulesOfProcedure.txt",
        storedName: "sample-rules-of-procedure.txt",
        content:
          "KWSMUN 7.0 — RULES OF PROCEDURE QUICK REFERENCE\n\n" +
          "1. Roll Call and Quorum\n" +
          "2. Setting the Agenda\n" +
          "3. General Speakers' List\n" +
          "4. Moderated and Unmoderated Caucuses\n" +
          "5. Points: Personal Privilege, Order, Inquiry\n" +
          "6. Draft Resolutions and Amendments\n" +
          "7. Voting Procedure\n\n" +
          "Full Rules of Procedure will be shared by your committee dais.\n",
      },
    ];
    const insert = db.prepare(
      `INSERT INTO resources
        (title, description, category, file_name, stored_name, mime_type, size_bytes, uploaded_at, uploaded_by)
       VALUES (?, ?, ?, ?, ?, 'text/plain', ?, ?, 'System')`,
    );
    for (const sample of samples) {
      const target = `${RESOURCES_DIR}/${sample.storedName}`;
      fs.writeFileSync(target, sample.content, "utf8");
      insert.run(
        sample.title,
        sample.description,
        sample.category,
        sample.fileName,
        sample.storedName,
        Buffer.byteLength(sample.content),
        nowIso,
      );
    }
  } catch (error) {
    console.error("Could not seed sample resources:", error);
  }
}
