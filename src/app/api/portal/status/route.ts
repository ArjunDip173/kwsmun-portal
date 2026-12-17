import { getDelegate } from "@/lib/delegates";
import { getDelegateSession } from "@/lib/auth";
import { buildPortalStatus } from "@/lib/portal";
import { fail, ok } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getDelegateSession();
  if (!session) return fail("Please sign in again.", 401);
  const delegate = getDelegate(session.delegateId);
  if (!delegate) return fail("Delegate record not found.", 404);
  return ok(buildPortalStatus(delegate), {
    headers: { "Cache-Control": "no-store" },
  });
}
