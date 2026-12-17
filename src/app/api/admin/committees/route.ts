import { requireApiAdmin, logAudit } from "@/lib/auth";
import { ensureCommittee, getCommitteesList } from "@/lib/delegates";
import { getDb } from "@/lib/db";
import { committeeSchema } from "@/lib/validation";
import { fail, ok, readJson } from "@/lib/api";
import type { Committee } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  return ok(
    { committees: getCommitteesList(true) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const parsed = committeeSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid committee.");
  }
  const db = getDb();
  const exists = db
    .prepare("SELECT id FROM committees WHERE lower(name) = lower(?)")
    .get(parsed.data.name);
  if (exists) return fail("A committee with that name already exists.", 409);
  ensureCommittee(parsed.data.name);
  const committee = db
    .prepare("SELECT * FROM committees WHERE name = ?")
    .get(parsed.data.name) as Committee;
  if (typeof parsed.data.is_active === "number") {
    db.prepare("UPDATE committees SET is_active = ? WHERE id = ?").run(
      parsed.data.is_active,
      committee.id,
    );
  }
  logAudit(
    auth.session.adminId,
    "COMMITTEE_CREATE",
    parsed.data.name,
  );
  return ok({ committee }, { status: 201 });
}
