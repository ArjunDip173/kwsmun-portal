import { endSession, getAdminSession, logAudit } from "@/lib/auth";
import { ok } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getAdminSession();
  if (session) {
    logAudit(session.adminId, "ADMIN_LOGOUT", session.username);
  }
  await endSession("admin");
  return ok({ ok: true });
}
