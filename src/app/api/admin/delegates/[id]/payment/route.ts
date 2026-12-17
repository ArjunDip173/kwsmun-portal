import { logAudit, requireApiAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getDelegate } from "@/lib/delegates";
import { PAYMENT_STATUSES } from "@/lib/constants";
import { fail, ok, parseId, readJson } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const numeric = parseId((await params).id);
  if (!numeric) return fail("Invalid delegate.");
  const delegate = getDelegate(numeric);
  if (!delegate) return fail("Delegate not found.", 404);
  const body = (await readJson(request)) as { status?: string; note?: string } | null;
  const status = body?.status as (typeof PAYMENT_STATUSES)[number] | undefined;
  if (!status || !PAYMENT_STATUSES.includes(status)) {
    return fail("Choose Unpaid, Partial or Paid.");
  }
  const note = String(body?.note ?? delegate.payment_note ?? "").trim().slice(0, 120);
  getDb()
    .prepare(
      "UPDATE delegates SET payment_status = ?, payment_note = ?, updated_at = ? WHERE id = ?",
    )
    .run(status, note, new Date().toISOString(), numeric);
  logAudit(
    auth.session.adminId,
    "PAYMENT_UPDATE",
    `${delegate.delegate_code} → ${status}${note ? ` (${note})` : ""}`,
  );
  return ok({ payment_status: status, payment_note: note });
}
