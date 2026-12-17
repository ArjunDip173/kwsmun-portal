import { requireApiAdmin, logAudit } from "@/lib/auth";
import { sendDelegateEmail } from "@/lib/email";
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
  const result = await sendDelegateEmail(numeric);
  if (result.ok) {
    logAudit(
      auth.session.adminId,
      "EMAIL_SEND",
      `Delegate #${numeric}`,
    );
    return ok(result);
  }
  return ok(result, { status: 502 });
}
