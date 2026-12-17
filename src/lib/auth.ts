import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "./db";
import { boardMember } from "./committee";
import {
  hashPassword,
  signSession,
  verifyPassword,
  verifyPasswordSync,
  verifySession,
} from "./crypto";
import {
  ADMIN_SESSION_TTL_SECONDS,
  cookieFor,
  SESSION_TTL_SECONDS,
  type AdminRole,
  type ScannerType,
} from "./constants";
import { getPinHash, verifyPinHash } from "./pins";
import type { SessionPayload, SessionType } from "./session";
import { sessionSecret } from "./session";
import type { Admin, Delegate } from "./types";

export type AdminSession = {
  adminId: number;
  username: string;
  name: string;
  role: AdminRole;
  scannerType: ScannerType | null;
};

export type DelegateSession = {
  delegateId: number;
  code: string;
  name: string;
};

/* ------------------------------------------------------------------ */
/* Cookies                                                             */
/* ------------------------------------------------------------------ */

/** True when the request reached us through the HTTPS front door. */
async function viaHttps() {
  return (await headers()).get("x-forwarded-proto") === "https";
}

export async function createSessionCookie(payload: SessionPayload) {
  const token = signSession(payload, sessionSecret());
  const cookieStore = await cookies();
  cookieStore.set(cookieFor(payload.type), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await viaHttps(), // Secure flag only works (and is only needed) over HTTPS
    path: "/",
    maxAge: Math.max(60, payload.exp - Math.floor(Date.now() / 1000)),
  });
}

export async function clearSessionCookie(type: SessionType) {
  const cookieStore = await cookies();
  cookieStore.set(cookieFor(type), "", {
    httpOnly: true,
    sameSite: "lax",
    secure: await viaHttps(),
    path: "/",
    maxAge: 0,
  });
}

async function readPayload(type: SessionType): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieFor(type))?.value;
  const payload = verifySession(token, sessionSecret());
  if (payload?.jti) {
    const revoked = getDb()
      .prepare("SELECT 1 FROM revoked_sessions WHERE jti = ?")
      .get(payload.jti);
    if (revoked) return null;
  }
  return payload;
}

/**
 * Sign out this device for real: clear the cookie and remember its id, so a copy
 * of the cookie (stolen, or left on a shared computer) stops working immediately.
 */
export async function endSession(type: SessionType) {
  const payload = await readPayload(type);
  if (payload?.jti) {
    const db = getDb();
    db.prepare("INSERT OR IGNORE INTO revoked_sessions (jti, expires_at) VALUES (?, ?)").run(
      payload.jti,
      payload.exp,
    );
    db.prepare("DELETE FROM revoked_sessions WHERE expires_at < ?").run(
      Math.floor(Date.now() / 1000),
    );
  }
  await clearSessionCookie(type);
}

/* ------------------------------------------------------------------ */
/* Admin sessions                                                      */
/* ------------------------------------------------------------------ */

export async function getAdminSession(): Promise<AdminSession | null> {
  const payload = await readPayload("admin");
  if (!payload || payload.type !== "admin" || !payload.sub) return null;
  const db = getDb();
  const admin = db
    .prepare(
      "SELECT id, username, full_name, role, scanner_type, session_version FROM admins WHERE id = ?",
    )
    .get(payload.sub) as
    | {
        id: number;
        username: string;
        full_name: string;
        role: AdminRole;
        scanner_type: ScannerType | null;
        session_version: number;
      }
    | undefined;
  if (!admin) return null;
  // Cookies issued before a password/role change carry an older version.
  if ((payload.sv ?? 0) !== admin.session_version) return null;
  return {
    adminId: admin.id,
    username: admin.username,
    name: admin.full_name,
    role: admin.role,
    scannerType: admin.scanner_type,
  };
}

export async function getDelegateSession(): Promise<DelegateSession | null> {
  const payload = await readPayload("delegate");
  if (!payload || payload.type !== "delegate" || !payload.sub) return null;
  const db = getDb();
  const delegate = db
    .prepare(
      "SELECT id, delegate_code, full_name, session_version FROM delegates WHERE id = ? AND delegate_code = ?",
    )
    .get(payload.sub, payload.code || "") as
    | { id: number; delegate_code: string; full_name: string; session_version: number }
    | undefined;
  if (!delegate) return null;
  // A new PIN signs out every device that used the old one.
  if ((payload.sv ?? 0) !== delegate.session_version) return null;
  return {
    delegateId: delegate.id,
    code: delegate.delegate_code,
    name: delegate.full_name,
  };
}

export async function requireAdminPage(
  roles?: AdminRole[],
): Promise<AdminSession> {
  const session = await getAdminSession();
  // A signed but revoked cookie reaches here; `expired` stops the middleware
  // from bouncing the user straight back to /admin.
  if (!session) redirect("/login?expired=1");
  // The published default password must be replaced before anything else.
  if (adminUsesDefaultPassword(session.adminId)) {
    redirect("/login/change-password");
  }
  if (roles && !roles.includes(session.role)) {
    if (session.role === "SCANNER_ADMIN") {
      redirect(scannerHome(session.scannerType));
    }
    redirect("/admin");
  }
  return session;
}

export async function requireDelegatePage(): Promise<DelegateSession> {
  const session = await getDelegateSession();
  if (!session) redirect("/portal/login?expired=1");
  return session;
}

/** The signed-in Executive Board member, for the committee screens. */
export async function requireApiBoard(): Promise<
  { ok: true; person: Delegate } | { ok: false; response: Response }
> {
  const session = await getDelegateSession();
  if (!session) {
    return { ok: false, response: Response.json({ error: "Sign in again." }, { status: 401 }) };
  }
  const person = boardMember(session.delegateId);
  if (!person) {
    return {
      ok: false,
      response: Response.json({ error: "Only the Executive Board can use this." }, { status: 403 }),
    };
  }
  return { ok: true, person };
}

export function scannerHome(scannerType: ScannerType | null) {
  if (scannerType === "CATERING") return "/admin/scanner/meals";
  if (scannerType === "HOSTEL") return "/admin/scanner/hostel";
  return "/admin/scanner/gate";
}

/* ------------------------------------------------------------------ */
/* Login / logout                                                      */
/* ------------------------------------------------------------------ */

/* Failure counting lives in rate-limit.ts. */

// Verified against when the account does not exist, so a wrong username takes
// as long to answer as a wrong password.
const DECOY_HASH = hashPassword("kwsmun-decoy-password");

export async function authenticateAdmin(
  username: string,
  password: string,
): Promise<Admin | null> {
  const db = getDb();
  const admin = db
    .prepare("SELECT * FROM admins WHERE lower(username) = lower(?)")
    .get(username.trim()) as Admin | undefined;
  const matches = await verifyPassword(password, admin?.password_hash ?? DECOY_HASH);
  return admin && matches ? admin : null;
}

export async function startAdminSession(admin: Admin) {
  const exp = Math.floor(Date.now() / 1000) + ADMIN_SESSION_TTL_SECONDS;
  await createSessionCookie({
    sub: admin.id,
    type: "admin",
    name: admin.full_name,
    role: admin.role,
    scannerType: admin.scanner_type,
    sv: admin.session_version ?? 0,
    jti: randomUUID(),
    exp,
  });
}

export async function authenticateDelegate(
  code: string,
  pin: string,
): Promise<Delegate | null> {
  const db = getDb();
  const delegate = db
    .prepare(
      "SELECT * FROM delegates WHERE upper(delegate_code) = upper(?)",
    )
    .get(code.trim()) as Delegate | undefined;
  const stored = delegate ? getPinHash(db, delegate.id) : null;
  const matches = await verifyPinHash(pin, stored ?? DECOY_HASH);
  if (!delegate || !stored || !matches) return null;
  return { ...delegate, login_pin: "" };
}

export async function startDelegateSession(delegate: Delegate) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  await createSessionCookie({
    sub: delegate.id,
    type: "delegate",
    name: delegate.full_name,
    code: delegate.delegate_code,
    sv: (delegate as Delegate & { session_version?: number }).session_version ?? 0,
    jti: randomUUID(),
    exp,
  });
}

export async function requireApiAdmin(
  roles?: AdminRole[],
): Promise<
  { ok: true; session: AdminSession } | { ok: false; response: Response }
> {
  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false,
      response: Response.json(
        { error: "Authentication required." },
        { status: 401 },
      ),
    };
  }
  if (adminUsesDefaultPassword(session.adminId)) {
    return {
      ok: false,
      response: Response.json(
        {
          error: "Change the default password before using the console.",
          mustChangePassword: true,
        },
        { status: 403 },
      ),
    };
  }
  if (roles && !roles.includes(session.role)) {
    return {
      ok: false,
      response: Response.json(
        { error: "You do not have permission to perform this action." },
        { status: 403 },
      ),
    };
  }
  return { ok: true, session };
}

/** Scan endpoints: staff, or the volunteer account assigned to this station. */
export async function requireApiStation(station: ScannerType) {
  const auth = await requireApiAdmin();
  if (!auth.ok) return auth;
  if (auth.session.role === "SCANNER_ADMIN" && auth.session.scannerType !== station) {
    return {
      ok: false as const,
      response: Response.json(
        { error: "This scanner account is assigned to another station." },
        { status: 403 },
      ),
    };
  }
  return auth;
}

export async function requestIp() {
  const headerStore = await headers();
  // Forwarded headers are client-controlled. Only trust them when the app is
  // deliberately placed behind a reverse proxy (TRUST_PROXY=true).
  if (process.env.TRUST_PROXY === "true") {
    // Take the last entry: it is the one our own proxy appended. Anything
    // before it was sent by the client and can be invented.
    return (
      headerStore.get("x-forwarded-for")?.split(",").pop()?.trim() ||
      headerStore.get("x-real-ip") ||
      "local"
    );
  }
  return "local";
}

/* ------------------------------------------------------------------ */
/* Admin management                                                    */
/* ------------------------------------------------------------------ */

export function createAdmin(input: {
  username: string;
  password: string;
  fullName: string;
  role: AdminRole;
  scannerType?: ScannerType | null;
}) {
  const db = getDb();
  return db
    .prepare(
      `INSERT INTO admins (username, password_hash, full_name, role, scanner_type)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      input.username.trim(),
      hashPassword(input.password),
      input.fullName.trim(),
      input.role,
      input.role === "SCANNER_ADMIN" ? input.scannerType || "GATE" : null,
    );
}

const DEFAULT_PASSWORDS = ["kwsmun7master"];
const defaultPasswordCache = new Map<string, boolean>();

/** True when this admin still signs in with the published default password. */
export function adminUsesDefaultPassword(adminId: number): boolean {
  const row = getDb()
    .prepare("SELECT password_hash FROM admins WHERE id = ?")
    .get(adminId) as { password_hash: string } | undefined;
  if (!row) return false;
  const cached = defaultPasswordCache.get(row.password_hash);
  if (cached !== undefined) return cached;
  const result = DEFAULT_PASSWORDS.some((candidate) =>
    verifyPasswordSync(candidate, row.password_hash),
  );
  defaultPasswordCache.set(row.password_hash, result);
  return result;
}

/** Signs out every existing session of this admin (all devices). */
export function revokeAdminSessions(adminId: number) {
  getDb()
    .prepare("UPDATE admins SET session_version = session_version + 1 WHERE id = ?")
    .run(adminId);
}

export function updateAdminPassword(adminId: number, password: string) {
  const db = getDb();
  db.prepare(
    "UPDATE admins SET password_hash = ?, session_version = session_version + 1 WHERE id = ?",
  ).run(hashPassword(password), adminId);
}

/* ------------------------------------------------------------------ */
/* Audit                                                               */
/* ------------------------------------------------------------------ */

export function logAudit(
  adminId: number | null,
  actionType: string,
  targetInfo: string,
) {
  try {
    const db = getDb();
    const now = new Date().toISOString();
    // Auto-save sends many identical updates while someone types: keep one line.
    if (actionType.endsWith("_UPDATE")) {
      const last = db
        .prepare("SELECT id, admin_id, action_type, target_info, timestamp FROM audit_logs ORDER BY id DESC LIMIT 1")
        .get() as
        | { id: number; admin_id: number | null; action_type: string; target_info: string; timestamp: string }
        | undefined;
      if (
        last &&
        last.admin_id === adminId &&
        last.action_type === actionType &&
        last.target_info === targetInfo &&
        Date.parse(now) - Date.parse(last.timestamp) < 2 * 60 * 1000
      ) {
        db.prepare("UPDATE audit_logs SET timestamp = ? WHERE id = ?").run(now, last.id);
        return;
      }
    }
    db.prepare(
      "INSERT INTO audit_logs (admin_id, action_type, target_info, timestamp) VALUES (?, ?, ?, ?)",
    ).run(adminId, actionType, targetInfo, now);
  } catch (error) {
    console.error("Audit log failed:", error);
  }
}
