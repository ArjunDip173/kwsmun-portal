import {
  getAdminSession,
  logAudit,
  startAdminSession,
  updateAdminPassword,
  adminUsesDefaultPassword,
  requestIp,
} from "@/lib/auth";
import { weakPasswordReason } from "@/lib/passwords";
import { loginBlocked, loginFailed, loginSucceeded } from "@/lib/rate-limit";
import { verifyPassword } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";
import { changePasswordSchema } from "@/lib/validation";
import type { Admin } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";


export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return fail("Authentication required.", 401);

  const parsed = changePasswordSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid request.");
  }
  const { currentPassword, newPassword } = parsed.data;

  const ip = await requestIp();
  const account = String(session.adminId);
  if (loginBlocked("password", ip, account)) {
    return fail("Too many attempts. Wait 5 minutes and try again.", 429);
  }
  const admin = getDb()
    .prepare("SELECT * FROM admins WHERE id = ?")
    .get(session.adminId) as Admin | undefined;
  if (!admin || !(await verifyPassword(currentPassword, admin.password_hash))) {
    loginFailed("password", ip, account);
    return fail("Your current password is incorrect.", 400);
  }
  loginSucceeded("password", ip, account);

  if (newPassword === currentPassword) {
    return fail("Choose a password different from the current one.");
  }
  const weak = weakPasswordReason(newPassword, admin.username);
  if (weak) return fail(weak);

  updateAdminPassword(admin.id, newPassword); // bumps session_version
  const fresh = getDb()
    .prepare("SELECT * FROM admins WHERE id = ?")
    .get(admin.id) as Admin;
  await startAdminSession(fresh); // keep this device signed in
  logAudit(admin.id, "PASSWORD_CHANGE", `${admin.username} changed own password`);
  return ok({
    ok: true,
    stillDefault: adminUsesDefaultPassword(admin.id),
    redirect: "/admin", // scanner accounts are forwarded to their station
  });
}
