import { requireApiAdmin } from "@/lib/auth";
import { buildOfflineEmail } from "@/lib/email";
import { logAudit } from "@/lib/auth";
import { getDelegate } from "@/lib/delegates";
import { fail, ok, parseId } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST, not GET: building this copy issues a new PIN, so a link someone clicks
// must not be able to trigger it.
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid delegate.");
  if (!getDelegate(numeric)) return fail("Delegate not found.", 404);
  try {
    const copy = await buildOfflineEmail(numeric);
    logAudit(auth.session.adminId, "PIN_RESET", `Delegate #${numeric} (offline email)`);
    return ok(copy, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Offline email build failed:", error);
    return fail("Could not build the offline email.", 500);
  }
}
