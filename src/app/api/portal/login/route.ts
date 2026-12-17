import {
  authenticateDelegate,
  logAudit,
  requestIp,
  startDelegateSession,
} from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { loginBlocked, loginFailed, loginSucceeded } from "@/lib/rate-limit";
import { portalLoginSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = await requestIp();
  const body = await readJson(request);
  const parsed = portalLoginSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Enter your delegate ID and PIN.");
  }
  const account = parsed.data.code.trim();
  if (loginBlocked("portal", ip, account)) {
    logAudit(null, "PORTAL_LOGIN_BLOCKED", `${parsed.data.code.slice(0, 20)} (rate limited)`);
    return fail("Too many attempts. Wait 5 minutes and try again.", 429);
  }

  const delegate = await authenticateDelegate(
    parsed.data.code,
    parsed.data.pin,
  );
  if (!delegate) {
    loginFailed("portal", ip, account);
    logAudit(null, "PORTAL_LOGIN_FAILED", `${account.slice(0, 20)} from ${ip}`);
    return fail(
      "That delegate ID and PIN combination was not found. Check your welcome email or ask the Secretariat desk.",
      401,
    );
  }

  loginSucceeded("portal", ip, account);
  await startDelegateSession(delegate);
  return ok({ ok: true, redirect: "/portal" });
}
