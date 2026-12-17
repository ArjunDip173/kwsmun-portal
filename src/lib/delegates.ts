import { getDb } from "./db";
import {
  generateGateToken,
  generatePin,
  generateToken,
} from "./crypto";
import { getPinHash, storePinHash } from "./pins";
import type { Delegate, MealVoucher, PackageType } from "./types";
import {
  CODE_PREFIXES,
  PERSON_TYPES,
  TEAM_NAMES,
  type DietaryType,
  type PersonType,
  type StaffAccess,
} from "./constants";

export type DelegateInput = {
  person_type: PersonType;
  staff_access: StaffAccess;
  full_name: string;
  email: string;
  phone: string;
  school: string;
  committee: string;
  portfolio: string;
  package_type: PackageType;
  dietary: DietaryType;
  allergy_medical_notes: string;
  bus_route: string;
  hostel_wing: string;
  room_number: string;
  guardian_contact: string;
};

export type DelegateSearchRow = Delegate & {
  days_present: number;
  days_list: string | null;
  meals_redeemed: number;
  meals_total: number;
};

/** Builds a LIKE pattern that treats %, _ and \ in user input literally. Pair with ESCAPE '\'. */
export function likePattern(query: string): string {
  return `%${query.trim().replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export function getDelegate(id: number): Delegate | undefined {
  return getDb().prepare("SELECT * FROM delegates WHERE id = ?").get(id) as
    | Delegate
    | undefined;
}

export function getDelegateByCode(code: string): Delegate | undefined {
  return getDb()
    .prepare("SELECT * FROM delegates WHERE upper(delegate_code) = upper(?)")
    .get(code.trim()) as Delegate | undefined;
}

export function getDelegateByGateToken(token: string): Delegate | undefined {
  return getDb()
    .prepare("SELECT * FROM delegates WHERE gate_qr_token = ?")
    .get(token.trim()) as Delegate | undefined;
}

export function getMealByToken(token: string): MealVoucher | undefined {
  return getDb()
    .prepare("SELECT * FROM meal_vouchers WHERE qr_token = ?")
    .get(token.trim()) as MealVoucher | undefined;
}

/** A message about the form that can be shown to the person filling it in. */
export class PersonError extends Error {}

/** Next free ID for this kind of person, e.g. KWSM7-086 or KWSM7-EB-004. */
function nextPersonCode(type: PersonType): string {
  const prefix = CODE_PREFIXES[type];
  // Deleted people keep their ID: reusing it would hand an old pass number to
  // someone new and block the restore.
  const rows = getDb()
    .prepare(
      `SELECT delegate_code FROM delegates WHERE delegate_code LIKE ?
       UNION ALL
       SELECT delegate_code FROM deleted_delegates WHERE delegate_code LIKE ?`,
    )
    .all(`${prefix}%`, `${prefix}%`) as Array<{ delegate_code: string }>;
  let max = 0;
  for (const row of rows) {
    const rest = row.delegate_code.slice(prefix.length);
    if (/^\d+$/.test(rest)) max = Math.max(max, Number(rest));
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

/**
 * Finds an existing committee by its name or by the short name in brackets
 * ("DISEC"). Committees are picked from the list, never created by typing.
 */
export function resolveCommittee(value: string): string | null {
  const wanted = value.trim().toLowerCase();
  if (!wanted) return null;
  const rows = getDb().prepare("SELECT name FROM committees").all() as Array<{ name: string }>;
  const match =
    rows.find((row) => row.name.toLowerCase() === wanted) ??
    rows.find((row) => /\(([^)]+)\)\s*$/.exec(row.name)?.[1].toLowerCase() === wanted);
  return match?.name ?? null;
}

/** The committee column for this person: a real committee, or their team's name. */
function committeeFor(input: DelegateInput): string {
  const team = TEAM_NAMES[input.person_type];
  if (team) return team;
  const name = resolveCommittee(input.committee);
  if (!name) throw new PersonError("Choose a committee from the list.");
  return name;
}

/** Sorts lists: delegates, then EB, OC and volunteers, each by ID number. */
export const PERSON_ORDER = (table = "") => {
  const column = table ? `${table}.` : "";
  return `CASE ${column}person_type ${PERSON_TYPES.map((type, index) => `WHEN '${type}' THEN ${index}`).join(" ")} ELSE 9 END,
    length(${column}delegate_code), ${column}delegate_code`;
};

export function ensureCommittee(name: string) {
  const db = getDb();
  const trimmed = name.trim();
  if (!trimmed) return;
  const existing = db
    .prepare("SELECT id FROM committees WHERE name = ?")
    .get(trimmed);
  if (existing) return;
  const max = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM committees")
    .get() as { m: number };
  db.prepare(
    "INSERT INTO committees (name, sort_order) VALUES (?, ?)",
  ).run(trimmed, max.m + 1);
}

export function insertMealVouchers(
  delegateId: number,
  packageType: PackageType,
) {
  const db = getDb();
  const meals =
    packageType === "RESIDENTIAL"
      ? (["BREAKFAST", "LUNCH", "DINNER"] as const)
      : (["BREAKFAST", "LUNCH"] as const);
  const insert = db.prepare(
    `INSERT OR IGNORE INTO meal_vouchers (delegate_id, day_number, meal_type, qr_token)
     VALUES (?, ?, ?, ?)`,
  );
  for (const day of [1, 2, 3]) {
    for (const meal of meals) {
      insert.run(delegateId, day, meal, generateToken(18));
    }
  }
}

export function syncMealVouchers(delegateId: number, packageType: PackageType) {
  const db = getDb();
  insertMealVouchers(delegateId, packageType);
  if (packageType === "NON_RESIDENTIAL") {
    // Dinner is residential-only. Keep already-redeemed rows for the audit trail.
    db.prepare(
      `DELETE FROM meal_vouchers
       WHERE delegate_id = ? AND meal_type = 'DINNER' AND status != 'REDEEMED'`,
    ).run(delegateId);
  }
}

export function createDelegate(input: DelegateInput): Delegate {
  const db = getDb();
  const now = new Date().toISOString();
  const pin = generatePin(6);
  const create = db.transaction(() => {
    const committee = committeeFor(input);
    const code = nextPersonCode(input.person_type);
    const result = db
      .prepare(
        `INSERT INTO delegates
          (delegate_code, full_name, email, phone, school, committee, portfolio,
           package_type, dietary, allergy_medical_notes, bus_route, hostel_wing,
           room_number, guardian_contact, login_pin, gate_qr_token, created_at, updated_at,
           person_type, staff_access)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        code,
        input.full_name.trim(),
        input.email.trim(),
        input.phone.trim(),
        input.school.trim(),
        committee,
        input.portfolio.trim(),
        input.package_type,
        input.dietary,
        input.allergy_medical_notes.trim(),
        input.bus_route.trim(),
        input.hostel_wing.trim(),
        input.room_number.trim(),
        input.guardian_contact.trim(),
        "",
        generateGateToken(),
        now,
        now,
        input.person_type,
        input.staff_access,
      );
    const id = Number(result.lastInsertRowid);
    insertMealVouchers(id, input.package_type);
    storePinHash(db, id, pin);
    return id;
  });
  const id = create();
  // The plaintext PIN exists only on this returned object; the database keeps a hash.
  return { ...getDelegate(id)!, login_pin: pin };
}

export function updateDelegate(id: number, input: DelegateInput): Delegate {
  const db = getDb();
  const now = new Date().toISOString();
  const update = db.transaction(() => {
    const committee = committeeFor(input);
    db.prepare(
      `UPDATE delegates SET
        full_name = ?, email = ?, phone = ?, school = ?, committee = ?,
        portfolio = ?, package_type = ?, dietary = ?, allergy_medical_notes = ?,
        bus_route = ?, hostel_wing = ?, room_number = ?, guardian_contact = ?,
        updated_at = ?, person_type = ?, staff_access = ?
       WHERE id = ?`,
    ).run(
      input.full_name.trim(),
      input.email.trim(),
      input.phone.trim(),
      input.school.trim(),
      committee,
      input.portfolio.trim(),
      input.package_type,
      input.dietary,
      input.allergy_medical_notes.trim(),
      input.bus_route.trim(),
      input.hostel_wing.trim(),
      input.room_number.trim(),
      input.guardian_contact.trim(),
      now,
      input.person_type,
      input.staff_access,
      id,
    );
    syncMealVouchers(id, input.package_type);
    if (input.package_type === "NON_RESIDENTIAL") {
      db.prepare(
        "UPDATE delegates SET hostel_status = 'OUT' WHERE id = ? AND hostel_status = 'IN'",
      ).run(id);
    }
  });
  update();
  return getDelegate(id)!;
}

export function deleteDelegate(id: number, adminId: number | null = null) {
  const db = getDb();
  // The snapshot and the removal succeed together or not at all.
  db.transaction(() => {
    // Keep a full snapshot so a mistaken delete can be restored from Recently deleted.
    const delegate = db.prepare("SELECT * FROM delegates WHERE id = ?").get(id) as
      | Record<string, unknown>
      | undefined;
    if (delegate) {
      const snapshot = {
        delegate,
        meal_vouchers: db.prepare("SELECT * FROM meal_vouchers WHERE delegate_id = ?").all(id),
        gate_attendance: db.prepare("SELECT * FROM gate_attendance WHERE delegate_id = ?").all(id),
        hostel_logs: db.prepare("SELECT * FROM hostel_logs WHERE delegate_id = ?").all(id),
        committee_rollcall: db.prepare("SELECT * FROM committee_rollcall WHERE delegate_id = ?").all(id),
        pin_hash: getPinHash(db, id),
      };
      db.prepare(
        "INSERT INTO deleted_delegates (delegate_code, full_name, snapshot, deleted_at, deleted_by) VALUES (?, ?, ?, ?, ?)",
      ).run(
        String(delegate.delegate_code),
        String(delegate.full_name),
        JSON.stringify(snapshot),
        new Date().toISOString(),
        adminId,
      );
    }
    db.prepare("DELETE FROM delegate_credentials WHERE delegate_id = ?").run(id);
    db.prepare("DELETE FROM admins WHERE person_id = ?").run(id);
    db.prepare("DELETE FROM delegates WHERE id = ?").run(id);
  })();
}

export function searchDelegates(options: {
  query?: string;
  committee?: string;
  packageType?: string;
  hostelStatus?: string;
  paymentStatus?: string;
  personType?: string;
  limit?: number;
}): DelegateSearchRow[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (options.query) {
    clauses.push(
      "(d.full_name LIKE ? ESCAPE '\\' OR d.delegate_code LIKE ? ESCAPE '\\' OR d.school LIKE ? ESCAPE '\\' OR d.portfolio LIKE ? ESCAPE '\\')",
    );
    const like = likePattern(options.query);
    params.push(like, like, like, like);
  }
  if (options.personType) {
    clauses.push("d.person_type = ?");
    params.push(options.personType);
  }
  if (options.committee) {
    clauses.push("d.committee = ?");
    params.push(options.committee);
  }
  if (options.packageType) {
    clauses.push("d.package_type = ?");
    params.push(options.packageType);
  }
  if (options.paymentStatus) {
    clauses.push("d.payment_status = ?");
    params.push(options.paymentStatus);
  }
  if (options.hostelStatus) {
    clauses.push("d.hostel_status = ?");
    params.push(options.hostelStatus);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const limit = Math.min(Math.max(options.limit ?? 500, 1), 2000);
  const rows = db
    .prepare(
      `SELECT d.*,
        (SELECT COUNT(*) FROM gate_attendance ga WHERE ga.delegate_id = d.id) AS days_present,
        (SELECT group_concat(ga.day_number) FROM gate_attendance ga WHERE ga.delegate_id = d.id) AS days_list,
        (SELECT COUNT(*) FROM meal_vouchers mv WHERE mv.delegate_id = d.id) AS meals_total,
        (SELECT COUNT(*) FROM meal_vouchers mv WHERE mv.delegate_id = d.id AND mv.status = 'REDEEMED') AS meals_redeemed
       FROM delegates d
       ${where}
       ORDER BY ${PERSON_ORDER("d")}
       LIMIT ${limit}`,
    )
    .all(...params) as DelegateSearchRow[];
  return rows;
}

/** Head counts. `total`, `residential` and `nonResidential` are delegates only. */
export function countDelegates() {
  const rows = getDb()
    .prepare(
      `SELECT person_type, COUNT(*) AS total,
        SUM(package_type = 'RESIDENTIAL') AS residential
       FROM delegates GROUP BY person_type`,
    )
    .all() as Array<{ person_type: PersonType; total: number; residential: number }>;
  const byType = Object.fromEntries(PERSON_TYPES.map((type) => [type, 0])) as Record<PersonType, number>;
  for (const row of rows) byType[row.person_type] = row.total;
  const delegates = rows.find((row) => row.person_type === "DELEGATE");
  const total = delegates?.total ?? 0;
  const residential = delegates?.residential ?? 0;
  return {
    total,
    residential,
    nonResidential: total - residential,
    byType,
    people: rows.reduce((sum, row) => sum + row.total, 0),
  };
}

export function getCommitteesList(includeInactive = false) {
  return getDb()
    .prepare(
      `SELECT * FROM committees ${includeInactive ? "" : "WHERE is_active = 1"} ORDER BY sort_order ASC, name ASC`,
    )
    .all() as import("./types").Committee[];
}

