import { requireApiAdmin, logAudit } from "@/lib/auth";
import { getDelegate } from "@/lib/delegates";
import { generateGatePass } from "@/lib/pass";
import { fail, ok, parseId } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  try {
    await generateGatePass(delegate, true);
    logAudit(
      auth.session.adminId,
      "PASS_REGENERATE",
      `${delegate.delegate_code} · ${delegate.full_name}`,
    );
    return ok({ ok: true, passUrl: `/api/passes/${delegate.delegate_code}` });
  } catch (error) {
    console.error("Pass regeneration failed:", error);
    return fail("Could not regenerate the gate pass.", 500);
  }
}
