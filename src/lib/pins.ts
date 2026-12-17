import crypto from "node:crypto";
import type Database from "better-sqlite3";
import { generatePin, scryptAsync } from "./crypto";

/**
 * Delegate PINs are never stored. Only a salted scrypt hash lives in
 * `delegate_credentials`, so a copy of the database or a backup cannot be used
 * to sign in as a delegate. The plaintext exists only in the response that
 * creates or resets it (and in the email that carries it).
 */

const normalise = (pin: string) => pin.trim().toUpperCase();

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(normalise(pin), salt, 32).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export async function verifyPinHash(pin: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const derived = await scryptAsync(normalise(pin), salt, 32);
  const expected = Buffer.from(hash, "hex");
  return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
}

export function storePinHash(
  db: Database.Database,
  delegateId: number,
  pin: string,
) {
  db.prepare(
    `INSERT INTO delegate_credentials (delegate_id, pin_hash, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(delegate_id) DO UPDATE SET pin_hash = excluded.pin_hash, updated_at = excluded.updated_at`,
  ).run(delegateId, hashPin(pin), new Date().toISOString());
}

/** Signs out every device that logged in with the previous PIN. */
export function revokeDelegateSessions(db: Database.Database, delegateId: number) {
  db.prepare("UPDATE delegates SET session_version = session_version + 1 WHERE id = ?").run(delegateId);
}

/** Generates a fresh PIN, stores its hash, and returns the plaintext once. */
export function resetDelegatePin(
  db: Database.Database,
  delegateId: number,
): string {
  const pin = generatePin(6);
  storePinHash(db, delegateId, pin);
  db.prepare("UPDATE delegates SET login_pin = '' WHERE id = ?").run(delegateId);
  revokeDelegateSessions(db, delegateId);
  return pin;
}

/** Moves any plaintext PIN left in `delegates.login_pin` into hashed storage. */
export function hashLegacyPins(db: Database.Database): number {
  const rows = db
    .prepare("SELECT id, login_pin FROM delegates WHERE login_pin != ''")
    .all() as Array<{ id: number; login_pin: string }>;
  const missing = db
    .prepare(
      "SELECT id FROM delegates WHERE login_pin = '' AND id NOT IN (SELECT delegate_id FROM delegate_credentials)",
    )
    .all() as Array<{ id: number }>;
  const run = db.transaction(() => {
    for (const row of rows) {
      storePinHash(db, row.id, row.login_pin);
      db.prepare("UPDATE delegates SET login_pin = '' WHERE id = ?").run(row.id);
    }
    // A delegate with no credential at all gets a random, unknown PIN;
    // use "Reset PIN" to issue a real one.
    for (const row of missing) storePinHash(db, row.id, generatePin(10));
  });
  run();
  return rows.length;
}

export function getPinHash(
  db: Database.Database,
  delegateId: number,
): string | null {
  const row = db
    .prepare("SELECT pin_hash FROM delegate_credentials WHERE delegate_id = ?")
    .get(delegateId) as { pin_hash: string } | undefined;
  return row?.pin_hash ?? null;
}
