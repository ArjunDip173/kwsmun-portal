import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import Database from "better-sqlite3";
import { requireApiAdmin, logAudit } from "@/lib/auth";
import { closeDb, createBackup, getDb, reopenDb } from "@/lib/db";
import {
  BACKUPS_DIR,
  DATABASE_PATH,
  ensureDataDirectories,
  PASSES_DIR,
} from "@/lib/paths";
import { ensureCommittee, getDelegate } from "@/lib/delegates";
import { syncStaffAccount } from "@/lib/staff";
import { PERSON_TYPES, STAFF_ACCESS, TEAM_NAMES, type PersonType } from "@/lib/constants";
import { generateGatePass } from "@/lib/pass";
import { generateGateToken, generateToken } from "@/lib/crypto";
import { hashLegacyPins } from "@/lib/pins";
import { decryptBackup, isEncryptedBackup } from "@/lib/backup-crypto";
import { fail, ok } from "@/lib/api";
import type { Delegate } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SourceDelegate = Record<string, unknown>;

function str(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function removeSqliteFiles(target: string) {
  for (const file of [target, `${target}-wal`, `${target}-shm`]) {
    try {
      fs.unlinkSync(file);
    } catch {
      /* file may not exist */
    }
  }
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return fail("Upload a .sqlite database file.");
  }
  const file = formData.get("file");
  const mode = String(formData.get("mode") || "merge");
  if (mode !== "merge" && mode !== "replace") {
    return fail("Choose merge or replace mode.");
  }
  if (!(file instanceof File)) return fail("Choose a .sqlite file.");
  if (file.size > 50 * 1024 * 1024) return fail("File is too large (max 50 MB).");

  let buffer: Buffer = Buffer.from(await file.arrayBuffer());
  if (isEncryptedBackup(buffer)) {
    const passphrase = String(formData.get("passphrase") || "");
    if (!passphrase) {
      return fail("This backup is encrypted. Enter its passphrase.", 400);
    }
    const plain = decryptBackup(buffer, passphrase);
    if (!plain) return fail("Wrong passphrase, or the file is damaged.", 400);
    buffer = plain;
  }
  if (!buffer.subarray(0, 16).toString("utf8").startsWith("SQLite format 3")) {
    return fail("That file is not a SQLite database.");
  }

  ensureDataDirectories();
  const tempName = `upload-${Date.now()}-${crypto.randomBytes(3).toString("hex")}.sqlite`;
  const tempPath = path.join(BACKUPS_DIR, tempName);
  fs.writeFileSync(tempPath, buffer);

  let source: Database.Database | undefined;
  try {
    source = new Database(tempPath, { readonly: true, fileMustExist: true });
    source.prepare("SELECT COUNT(*) FROM delegates").get();
    source.prepare("SELECT COUNT(*) FROM meal_vouchers").get();
    if (source.pragma("quick_check", { simple: true }) !== "ok") throw new Error("damaged");
  } catch {
    try {
      source?.close();
    } catch {
      /* ignore */
    }
    removeSqliteFiles(tempPath);
    return fail(
      "That database is missing the KWSMUN delegate tables. Choose a database exported from this system.",
    );
  }

  const backup = createBackup(`pre-import-${mode}`);

  try {
    if (mode === "replace") {
      const sourceAdminCount = (
        source.prepare("SELECT COUNT(*) AS c FROM admins").get() as { c: number }
      ).c;
      const masters = (
        source.prepare("SELECT COUNT(*) AS c FROM admins WHERE role = 'MASTER_ADMIN'").get() as {
          c: number;
        }
      ).c;
      if (masters === 0) {
        source.close();
        removeSqliteFiles(tempPath);
        return fail("That database has no Master Admin account, so nobody could manage it. Nothing was changed.");
      }
      source.close();
      closeDb();
      for (const suffix of ["-wal", "-shm"]) {
        try {
          fs.unlinkSync(`${DATABASE_PATH}${suffix}`);
        } catch {
          /* ignore */
        }
      }
      fs.copyFileSync(tempPath, DATABASE_PATH);
      reopenDb();
      removeSqliteFiles(tempPath);
      // Account IDs mean different people in the imported database: end every
      // session so nobody inherits someone else's access.
      const replaced = getDb();
      const version = Math.floor(Date.now() / 1000);
      replaced.prepare("UPDATE admins SET session_version = ?").run(version);
      replaced.prepare("UPDATE delegates SET session_version = ?").run(version);
      // Existing pass images carry the old QR codes.
      for (const name of fs.readdirSync(PASSES_DIR)) {
        if (name.endsWith(".png")) fs.rmSync(path.join(PASSES_DIR, name), { force: true });
      }
      const everyone = replaced.prepare("SELECT * FROM delegates").all() as Delegate[];
      for (let index = 0; index < everyone.length; index += 5) {
        await Promise.allSettled(
          everyone.slice(index, index + 5).map((delegate) => generateGatePass(delegate, true)),
        );
      }
      logAudit(
        // The importer's ID may not exist (or be someone else) in the new database.
        null,
        "DATABASE_IMPORT_REPLACE",
        `${file.name} · ${sourceAdminCount} admin accounts`,
      );
      return ok({
        ok: true,
        mode,
        backup: backup.name,
        adminCount: sourceAdminCount,
        message:
          "Database replaced and everyone has been signed out. Sign in again with a Master Admin account from the imported database.",
      });
    }

    /* ----------------------------- Merge ----------------------------- */
    const sourceDelegates = source
      .prepare("SELECT * FROM delegates ORDER BY delegate_code ASC")
      .all() as SourceDelegate[];
    const sourceHasCredentials = Boolean(
      source
        .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'delegate_credentials'")
        .get(),
    );
    const sourceCommittees = source
      .prepare("SELECT name FROM committees")
      .all() as Array<{ name: string }>;
    const sourceSchedule = source
      .prepare("SELECT * FROM schedule_events")
      .all() as SourceDelegate[];

    const db = getDb();
    let importedDelegates = 0;
    let skippedDelegates = 0;
    const importedIds: number[] = [];

    const merge = db.transaction(() => {
      // "Organising Committee" and "Volunteers" are teams, never committees.
      const teams = Object.values(TEAM_NAMES) as string[];
      for (const committee of sourceCommittees) {
        if (committee.name && !teams.includes(committee.name)) ensureCommittee(committee.name);
      }

      const insertSchedule = db.prepare(
        `INSERT INTO schedule_events
          (day_number, date_label, start_time, end_time, title, location, category, meal_type, created_at)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE NOT EXISTS (
           SELECT 1 FROM schedule_events WHERE day_number = ? AND start_time = ? AND title = ?
         )`,
      );
      for (const event of sourceSchedule) {
        insertSchedule.run(
          Number(event.day_number) || 1,
          str(event.date_label, "Dec 18"),
          str(event.start_time, "09:00"),
          str(event.end_time, "10:00"),
          str(event.title, "Imported event"),
          str(event.location),
          str(event.category, "COMMITTEE"),
          str(event.meal_type, "NONE"),
          str(event.created_at, new Date().toISOString()),
          Number(event.day_number) || 1,
          str(event.start_time, "09:00"),
          str(event.title, "Imported event"),
        );
      }

      for (const row of sourceDelegates) {
        const code = str(row.delegate_code);
        if (!code) continue;
        const existing = db
          .prepare("SELECT id FROM delegates WHERE delegate_code = ?")
          .get(code) as { id: number } | undefined;
        if (existing) {
          skippedDelegates += 1;
          continue;
        }
        const personType = (PERSON_TYPES as readonly string[]).includes(str(row.person_type))
          ? (str(row.person_type) as PersonType)
          : "DELEGATE";
        // Only a Master Admin merges backups, so staff logins may come with them.
        const staffAccess =
          TEAM_NAMES[personType] && (STAFF_ACCESS as readonly string[]).includes(str(row.staff_access))
            ? str(row.staff_access)
            : "";
        if (!TEAM_NAMES[personType]) ensureCommittee(str(row.committee, "Unassigned"));

        let gateToken = str(row.gate_qr_token) || generateGateToken();
        const tokenClash = db
          .prepare("SELECT id FROM delegates WHERE gate_qr_token = ?")
          .get(gateToken);
        if (tokenClash) gateToken = generateGateToken();

        const now = new Date().toISOString();
        const linkedId = Number(
          db
            .prepare(
              `INSERT INTO delegates
                (delegate_code, full_name, email, phone, school, committee, portfolio,
                 package_type, dietary, allergy_medical_notes, bus_route, hostel_wing,
                 room_number, guardian_contact, hostel_status, last_hostel_action_at,
                 login_pin, gate_qr_token, email_sent, email_sent_at, created_at, updated_at,
                 payment_status, payment_note, person_type, staff_access)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              code,
              str(row.full_name, "Imported Delegate"),
              str(row.email),
              str(row.phone),
              str(row.school),
              str(row.committee, "Unassigned"),
              str(row.portfolio),
              str(row.package_type) === "RESIDENTIAL"
                ? "RESIDENTIAL"
                : "NON_RESIDENTIAL",
              ["VEG", "NON_VEG", "OTHER"].includes(str(row.dietary))
                ? str(row.dietary)
                : "VEG",
              str(row.allergy_medical_notes),
              str(row.bus_route),
              str(row.hostel_wing),
              str(row.room_number),
              str(row.guardian_contact),
              str(row.hostel_status) === "IN" ? "IN" : "OUT",
              str(row.last_hostel_action_at) || null,
              str(row.login_pin),
              gateToken,
              Number(row.email_sent) ? 1 : 0,
              str(row.email_sent_at) || null,
              str(row.created_at, now),
              str(row.updated_at, now),
              ["UNPAID", "PARTIAL", "PAID"].includes(str(row.payment_status))
                ? str(row.payment_status)
                : "UNPAID",
              str(row.payment_note),
              personType,
              staffAccess,
            ).lastInsertRowid,
        );
        const added = getDelegate(linkedId);
        if (added?.staff_access) syncStaffAccount(added);
        importedIds.push(linkedId);
        importedDelegates += 1;

        // Newer backups carry hashed PINs; older ones carry plaintext, which
        // hashLegacyPins() converts once the merge is done.
        if (sourceHasCredentials) {
          const credential = source
            .prepare("SELECT pin_hash FROM delegate_credentials WHERE delegate_id = ?")
            .get(Number(row.id)) as { pin_hash: string } | undefined;
          if (credential?.pin_hash) {
            db.prepare(
              "INSERT OR REPLACE INTO delegate_credentials (delegate_id, pin_hash, updated_at) VALUES (?, ?, ?)",
            ).run(linkedId, credential.pin_hash, now);
          }
        }

        const sourceMeals = source
          .prepare("SELECT * FROM meal_vouchers WHERE delegate_id = ?")
          .all(Number(row.id)) as SourceDelegate[];
        const insertMeal = db.prepare(
          `INSERT OR IGNORE INTO meal_vouchers
            (delegate_id, day_number, meal_type, qr_token, status, redeemed_at, scanned_by_admin_id)
           VALUES (?, ?, ?, ?, ?, ?, NULL)`,
        );
        for (const meal of sourceMeals) {
          let token = str(meal.qr_token) || generateToken(18);
          const mealClash = db
            .prepare("SELECT id FROM meal_vouchers WHERE qr_token = ?")
            .get(token);
          if (mealClash) token = generateToken(18);
          insertMeal.run(
            linkedId,
            Number(meal.day_number) || 1,
            str(meal.meal_type, "LUNCH"),
            token,
            ["LOCKED", "AVAILABLE", "REDEEMED"].includes(str(meal.status))
              ? str(meal.status)
              : "LOCKED",
            str(meal.redeemed_at) || null,
          );
        }

        const sourceAttendance = source
          .prepare("SELECT * FROM gate_attendance WHERE delegate_id = ?")
          .all(Number(row.id)) as SourceDelegate[];
        const insertAttendance = db.prepare(
          `INSERT OR IGNORE INTO gate_attendance
            (delegate_id, day_number, checked_in_at, verified_by_admin_id, method)
           VALUES (?, ?, ?, NULL, ?)`,
        );
        for (const attendance of sourceAttendance) {
          insertAttendance.run(
            linkedId,
            Number(attendance.day_number) || 1,
            str(attendance.checked_in_at, now),
            str(attendance.method) === "MANUAL" ? "MANUAL" : "QR_SCAN",
          );
        }

        const sourceLogs = source
          .prepare("SELECT * FROM hostel_logs WHERE delegate_id = ?")
          .all(Number(row.id)) as SourceDelegate[];
        const insertLog = db.prepare(
          `INSERT INTO hostel_logs (delegate_id, action, timestamp, scanned_by_admin_id, notes)
           VALUES (?, ?, ?, NULL, ?)`,
        );
        for (const log of sourceLogs) {
          insertLog.run(
            linkedId,
            str(log.action) === "ENTRY" ? "ENTRY" : "EXIT",
            str(log.timestamp, now),
            str(log.notes),
          );
        }
      }
    });
    merge();
    source.close();
    removeSqliteFiles(tempPath);

    hashLegacyPins(db);

    // Re-render passes for imported delegates.
    for (let index = 0; index < importedIds.length; index += 5) {
      const batch = importedIds.slice(index, index + 5);
      const rows = db
        .prepare(
          `SELECT * FROM delegates WHERE id IN (${batch.map(() => "?").join(",")})`,
        )
        .all(...batch) as Delegate[];
      await Promise.allSettled(rows.map((delegate) => generateGatePass(delegate, true)));
    }

    logAudit(
      auth.session.adminId,
      "DATABASE_IMPORT_MERGE",
      `${importedDelegates} delegates imported · ${skippedDelegates} existing`,
    );

    return ok({
      ok: true,
      mode,
      backup: backup.name,
      importedDelegates,
      skippedDelegates,
      totalSourceDelegates: sourceDelegates.length,
    });
  } catch (error) {
    console.error("Database import failed:", error);
    try {
      source.close();
    } catch {
      /* ignore */
    }
    try {
      removeSqliteFiles(tempPath);
    } catch {
      /* ignore */
    }
    return fail(
      error instanceof Error
        ? `Import failed: ${error.message}. A safety backup was created (${backup.name}).`
        : "Import failed. A safety backup was created.",
      500,
    );
  }
}
