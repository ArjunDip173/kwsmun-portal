import { getDb } from "./db";
import { generatePin, hashPassword } from "./crypto";
import type { AdminRole, ScannerType, StaffAccess } from "./constants";
import type { Delegate } from "./types";

/**
 * Staff logins for OC members and volunteers. Each one is an ordinary console
 * account linked to the person's record, so it is created, changed and removed
 * with them. The username is their ID.
 */

export type StaffAccount = {
  id: number;
  username: string;
  role: AdminRole;
  scanner_type: ScannerType | null;
};

export type StaffLogin = { username: string; password: string };

/** Easy to copy from a printed slip: no capitals and no 0/o or 1/l look-alikes. */
function generateStaffPassword() {
  return [generatePin(4), generatePin(4), generatePin(4)].join("-").toLowerCase();
}

function accountFor(access: Exclude<StaffAccess, "">): { role: AdminRole; scanner: ScannerType | null } {
  return access === "SECRETARIAT"
    ? { role: "SECRETARIAT_ADMIN", scanner: null }
    : { role: "SCANNER_ADMIN", scanner: access };
}

export function staffAccount(personId: number): StaffAccount | undefined {
  return getDb()
    .prepare("SELECT id, username, role, scanner_type FROM admins WHERE person_id = ?")
    .get(personId) as StaffAccount | undefined;
}

function freeUsername(code: string) {
  const taken = getDb().prepare("SELECT 1 FROM admins WHERE lower(username) = lower(?)");
  let candidate = code;
  for (let suffix = 2; taken.get(candidate); suffix += 1) candidate = `${code}-${suffix}`;
  return candidate;
}

/**
 * Makes the staff login match the person's record. Returns the new login when
 * one was just created, so it can be shown once.
 */
export function syncStaffAccount(person: Delegate): StaffLogin | null {
  const db = getDb();
  const existing = staffAccount(person.id);
  if (!person.staff_access) {
    if (existing) db.prepare("DELETE FROM admins WHERE id = ?").run(existing.id);
    return null;
  }
  const { role, scanner } = accountFor(person.staff_access);
  if (existing) {
    // A change of duty signs the account out so the new permissions apply.
    const changed = existing.role !== role || existing.scanner_type !== scanner;
    db.prepare(
      "UPDATE admins SET full_name = ?, role = ?, scanner_type = ?, session_version = session_version + ? WHERE id = ?",
    ).run(person.full_name, role, scanner, changed ? 1 : 0, existing.id);
    return null;
  }
  const login = { username: freeUsername(person.delegate_code), password: generateStaffPassword() };
  db.prepare(
    `INSERT INTO admins (username, password_hash, full_name, role, scanner_type, person_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(login.username, hashPassword(login.password), person.full_name, role, scanner, person.id);
  return login;
}

/**
 * A new password for this person's staff login. Nothing changes until `apply`
 * is called, so a failed email leaves the old password working.
 */
export function prepareStaffPassword(personId: number): (StaffLogin & { apply: () => void }) | null {
  const account = staffAccount(personId);
  if (!account) return null;
  const password = generateStaffPassword();
  return {
    username: account.username,
    password,
    apply: () => {
      getDb()
        .prepare("UPDATE admins SET password_hash = ?, session_version = session_version + 1 WHERE id = ?")
        .run(hashPassword(password), account.id);
    },
  };
}
