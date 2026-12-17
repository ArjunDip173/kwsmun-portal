import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { SCHEMA_SQL } from "./schema";
import {
  BACKUPS_DIR,
  DATABASE_PATH,
  ensureDataDirectories,
  restrictDataPermissions,
} from "./paths";
import { seedDatabase } from "./seed";
import { hashLegacyPins } from "./pins";

type GlobalWithDb = typeof globalThis & {
  __kwsmunDb?: Database.Database;
  __kwsmunDbInitialised?: boolean;
  __kwsmunBackupTimer?: NodeJS.Timeout;
};

const globalForDb = globalThis as GlobalWithDb;

function ensureColumn(
  db: Database.Database,
  table: string,
  column: string,
  definition: string,
) {
  const columns = db
    .prepare(`PRAGMA table_info(${table})`)
    .all() as Array<{ name: string }>;
  if (!columns.some((item) => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function migrate(db: Database.Database) {
  // Forward-compatible upgrades for databases created by earlier builds.
  ensureColumn(db, "admins", "scanner_type", "TEXT");
  ensureColumn(db, "admins", "session_version", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "delegates", "updated_at", "TEXT");
  ensureColumn(db, "delegates", "session_version", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "delegates", "payment_status", "TEXT NOT NULL DEFAULT 'UNPAID'");
  ensureColumn(db, "delegates", "payment_note", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "delegates", "last_hostel_action_at", "TEXT");
  ensureColumn(db, "delegates", "person_type", "TEXT NOT NULL DEFAULT 'DELEGATE'");
  ensureColumn(db, "delegates", "staff_access", "TEXT NOT NULL DEFAULT ''");
  // A staff login that belongs to an OC member or volunteer.
  ensureColumn(db, "admins", "person_id", "INTEGER");
  db.exec(`
    CREATE TABLE IF NOT EXISTS committees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'GENERAL',
      file_name TEXT NOT NULL,
      stored_name TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      uploaded_by TEXT NOT NULL DEFAULT ''
    );
  `);
  // Notice the Executive Board posts for its own committee.
  ensureColumn(db, "committees", "notice", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "committees", "notice_by", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "committees", "notice_at", "TEXT");
}

function timestamp() {
  return new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\..+/, "")
    .replace("T", "-");
}

/**
 * VACUUM INTO writes a complete, consistent copy (including anything still in
 * the write-ahead log), which a plain file copy does not guarantee.
 */
function snapshotTo(db: Database.Database, target: string) {
  const temp = `${target}.tmp`;
  fs.rmSync(temp, { force: true });
  db.prepare("VACUUM INTO ?").run(temp);
  fs.renameSync(temp, target);
}

function autoBackup(db: Database.Database) {
  try {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    const files = fs
      .readdirSync(BACKUPS_DIR)
      .filter((file) => file.startsWith("auto-") && file.endsWith(".sqlite"))
      .map((file) => {
        const full = path.join(BACKUPS_DIR, file);
        return { file, full, mtime: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime);

    const interval = 6 * 60 * 60 * 1000;
    if (files.length > 0 && Date.now() - files[0].mtime < interval) {
      return;
    }

    snapshotTo(db, path.join(BACKUPS_DIR, `auto-${timestamp()}.sqlite`));

    // Keep the 30 most recent automatic snapshots.
    const refreshed = fs
      .readdirSync(BACKUPS_DIR)
      .filter((file) => file.startsWith("auto-") && file.endsWith(".sqlite"))
      .map((file) => ({ file, mtime: fs.statSync(path.join(BACKUPS_DIR, file)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);
    refreshed.slice(30).forEach((entry) => {
      try {
        fs.unlinkSync(path.join(BACKUPS_DIR, entry.file));
      } catch {
        /* ignore cleanup errors */
      }
    });
  } catch (error) {
    console.error("Automatic backup failed:", error);
  }
}

function initialise(): Database.Database {
  ensureDataDirectories();
  restrictDataPermissions();
  const db = new Database(DATABASE_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 8000");
  db.exec(SCHEMA_SQL);
  migrate(db);
  seedDatabase(db);
  hashLegacyPins(db);
  autoBackup(db);
  // The server can run for days: keep taking snapshots while it does.
  if (!globalForDb.__kwsmunBackupTimer && process.env.NEXT_PHASE !== "phase-production-build") {
    globalForDb.__kwsmunBackupTimer = setInterval(() => {
      if (globalForDb.__kwsmunDb) autoBackup(globalForDb.__kwsmunDb);
    }, 30 * 60 * 1000);
    globalForDb.__kwsmunBackupTimer.unref();
  }
  return db;
}

export function getDb(): Database.Database {
  if (!globalForDb.__kwsmunDb) {
    globalForDb.__kwsmunDb = initialise();
    globalForDb.__kwsmunDbInitialised = true;
  }
  return globalForDb.__kwsmunDb;
}

export function closeDb() {
  if (globalForDb.__kwsmunDb) {
    try {
      globalForDb.__kwsmunDb.pragma("wal_checkpoint(TRUNCATE)");
      globalForDb.__kwsmunDb.close();
    } catch {
      /* already closed */
    }
    globalForDb.__kwsmunDb = undefined;
    globalForDb.__kwsmunDbInitialised = false;
  }
}

export function reopenDb() {
  closeDb();
  return getDb();
}

export function createBackup(label = "manual"): {
  name: string;
  path: string;
  size: number;
  createdAt: string;
} {
  const db = getDb();
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const safeLabel = label.replace(/[^a-z0-9-]/gi, "").toLowerCase() || "manual";
  const name = `${safeLabel}-${timestamp()}-${crypto.randomBytes(2).toString("hex")}.sqlite`;
  const target = path.join(BACKUPS_DIR, name);
  snapshotTo(db, target);

  // Verify the snapshot opens cleanly.
  const check = new Database(target, { readonly: true });
  try {
    check.prepare("SELECT COUNT(*) FROM delegates").get();
  } finally {
    check.close();
    for (const suffix of ["-wal", "-shm"]) {
      try {
        fs.unlinkSync(`${target}${suffix}`);
      } catch {
        /* sidecars may not exist */
      }
    }
  }

  return {
    name,
    path: target,
    size: fs.statSync(target).size,
    createdAt: new Date().toISOString(),
  };
}

export function listBackups() {
  if (!fs.existsSync(BACKUPS_DIR)) return [];
  return fs
    .readdirSync(BACKUPS_DIR)
    .filter((file) => file.endsWith(".sqlite"))
    .map((file) => {
      const full = path.join(BACKUPS_DIR, file);
      const stat = fs.statSync(full);
      return {
        name: file,
        size: stat.size,
        modifiedAt: stat.mtime.toISOString(),
        automatic: file.startsWith("auto-"),
      };
    })
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}

export function getAllTables(): string[] {
  const db = getDb();
  return (
    db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all() as Array<{ name: string }>
  ).map((row) => row.name);
}

export function dumpDatabaseJson() {
  const db = getDb();
  const result: Record<string, unknown[]> = {};
  for (const table of getAllTables()) {
    result[table] = db.prepare(`SELECT * FROM "${table}"`).all();
  }
  return {
    exportedAt: new Date().toISOString(),
    conference: "KWSMUN 7.0",
    tables: result,
  };
}
