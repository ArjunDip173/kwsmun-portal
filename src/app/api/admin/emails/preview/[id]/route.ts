import { requireApiAdmin } from "@/lib/auth";
import { buildEmailPreview } from "@/lib/email";
import { getDelegate } from "@/lib/delegates";
import { fail, ok, parseId } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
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
    const html = await buildEmailPreview(numeric);
    return ok({ html }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Email preview failed:", error);
    return fail("Could not build the email preview.", 500);
  }
}
