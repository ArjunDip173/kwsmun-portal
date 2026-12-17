import { logAudit, requireApiAdmin } from "@/lib/auth";
import { getDelegate } from "@/lib/delegates";
import { prepareStaffPassword, syncStaffAccount } from "@/lib/staff";
import { fail, ok, parseId } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Issues a new staff password for an OC member or volunteer. Shown once. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid person.");
  const person = getDelegate(numeric);
  if (!person) return fail("Person not found.", 404);
  if (!person.staff_access) return fail("This person has no staff login.");
  const created = syncStaffAccount(person);
  let login = created;
  if (!login) {
    const next = prepareStaffPassword(person.id);
    next?.apply();
    login = next && { username: next.username, password: next.password };
  }
  logAudit(auth.session.adminId, "STAFF_PASSWORD_RESET", `${person.delegate_code} · ${person.full_name}`);
  return ok({ staffLogin: login }, { headers: { "Cache-Control": "no-store" } });
}
