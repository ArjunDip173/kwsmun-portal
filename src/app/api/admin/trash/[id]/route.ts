import { logAudit, requireApiAdmin } from "@/lib/auth";
import { restoreDelegate } from "@/lib/trash";
import { fail, ok, parseId } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const numeric = parseId((await params).id);
  if (!numeric) return fail("Invalid entry.");
  const result = restoreDelegate(numeric);
  if (!result.ok) return fail(result.error, 409);
  logAudit(auth.session.adminId, "DELEGATE_RESTORE", result.code);
  return ok({ ok: true, code: result.code });
}
