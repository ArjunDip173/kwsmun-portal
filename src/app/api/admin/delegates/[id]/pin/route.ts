import { logAudit, requireApiAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getDelegate } from "@/lib/delegates";
import { resetDelegatePin } from "@/lib/pins";
import { fail, ok, parseId } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Issues a new login PIN. The plaintext is returned once and never stored. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid delegate.");
  const delegate = getDelegate(numeric);
  if (!delegate) return fail("Delegate not found.", 404);
  const pin = resetDelegatePin(getDb(), numeric);
  logAudit(
    auth.session.adminId,
    "PIN_RESET",
    `${delegate.delegate_code} · ${delegate.full_name}`,
  );
  return ok({ pin }, { headers: { "Cache-Control": "no-store" } });
}
