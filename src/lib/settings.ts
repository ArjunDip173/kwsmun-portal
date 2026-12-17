import { getDb } from "./db";
import { decryptSecret, encryptSecret } from "./crypto";
import { DEFAULT_SETTINGS } from "./schema";
import { resolveActiveDay } from "./time";

export type SettingsMap = Record<string, string>;

export function getSettings(): SettingsMap {
  const db = getDb();
  const rows = db
    .prepare("SELECT key, value FROM settings")
    .all() as Array<{ key: string; value: string }>;
  const map: SettingsMap = { ...DEFAULT_SETTINGS };
  for (const row of rows) map[row.key] = row.value;
  return map;
}

export function getSetting(key: string, fallback = ""): string {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row?.value ?? DEFAULT_SETTINGS[key] ?? fallback;
}

export function setSetting(key: string, value: string) {
  const db = getDb();
  db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(key, value, new Date().toISOString());
}

export function setSettings(values: SettingsMap) {
  const db = getDb();
  const now = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  );
  const transaction = db.transaction(() => {
    for (const [key, value] of Object.entries(values)) {
      upsert.run(key, value, now);
    }
  });
  transaction();
}

export function getActiveDay(): number {
  return resolveActiveDay(getSetting("active_day", "1"));
}

export function getPortalUrl(): string {
  return (
    getSetting("portal_url", process.env.PORTAL_URL || "http://localhost:3000") ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

export type SmtpConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
  configured: boolean;
};

export function getSmtpConfig(): SmtpConfig {
  const settings = getSettings();
  const host = settings.smtp_host || "";
  const user = settings.smtp_user || "";
  const pass = decryptSecret(settings.smtp_pass || "");
  const port = Number(settings.smtp_port || 587);
  return {
    host,
    port: Number.isFinite(port) ? port : 587,
    secure: settings.smtp_secure === "true" || port === 465,
    user,
    pass,
    fromName: settings.smtp_from_name || "KWSMUN 7.0 Secretariat",
    fromEmail: settings.smtp_from_email || "mun@kws.edu.np",
    configured: Boolean(host && (user ? pass : true)),
  };
}

export function storeSmtpPassword(password: string) {
  setSetting("smtp_pass", password ? encryptSecret(password) : "");
}

export function publicSettings(): Record<string, string | boolean> {
  const settings = { ...getSettings() };
  const hasPassword = Boolean(settings.smtp_pass);
  delete settings.smtp_pass;
  return { ...settings, smtp_pass_set: hasPassword };
}

export function getAnnouncement() {
  const db = getDb();
  return db
    .prepare("SELECT * FROM announcements WHERE id = 1")
    .get() as
    | {
        id: number;
        is_active: number;
        message: string;
        updated_at: string;
        updated_by: string;
      }
    | undefined;
}

export function getActiveAnnouncement() {
  const announcement = getAnnouncement();
  if (!announcement || !announcement.is_active || !announcement.message.trim()) {
    return null;
  }
  return announcement;
}
