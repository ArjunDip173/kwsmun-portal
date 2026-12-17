import {
  authenticateAdmin,
  logAudit,
  requestIp,
  scannerHome,
  startAdminSession,
} from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { loginBlocked, loginFailed, loginSucceeded } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = await requestIp();
  const body = await readJson(request);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid credentials.");
  }
  const account = parsed.data.username.trim();
  if (loginBlocked("admin", ip, account)) {
    logAudit(null, "LOGIN_BLOCKED", `Admin ${parsed.data.username.slice(0, 40)} (rate limited)`);
    return fail("Too many attempts. Wait 5 minutes and try again.", 429);
  }

  const admin = await authenticateAdmin(
    parsed.data.username,
    parsed.data.password,
  );
  if (!admin) {
    loginFailed("admin", ip, account);
    logAudit(null, "LOGIN_FAILED", `Admin ${account.slice(0, 40)} from ${ip}`);
    return fail("Incorrect username or password.", 401);
  }

  loginSucceeded("admin", ip, account);
  await startAdminSession(admin);
  logAudit(admin.id, "ADMIN_LOGIN", `${admin.username} · ${admin.role} · ${ip}`);

  const redirect =
    admin.role === "SCANNER_ADMIN"
      ? scannerHome(admin.scanner_type)
      : "/admin";

  return ok({
    ok: true,
    redirect,
    admin: {
      name: admin.full_name,
      role: admin.role,
      scannerType: admin.scanner_type,
    },
  });
}
