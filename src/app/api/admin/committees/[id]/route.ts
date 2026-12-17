import { requireApiAdmin, logAudit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { committeeSchema } from "@/lib/validation";
import { setCommitteeNotice } from "@/lib/committee";
import { fail, ok, parseId, readJson } from "@/lib/api";
import type { Committee } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid committee.");
  const parsed = committeeSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid committee.");
  }
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM committees WHERE id = ?")
    .get(numeric) as Committee | undefined;
  if (!existing) return fail("Committee not found.", 404);

  const duplicate = db
    .prepare("SELECT id FROM committees WHERE lower(name) = lower(?) AND id != ?")
    .get(parsed.data.name, numeric);
  if (duplicate) return fail("Another committee already uses that name.", 409);

  const rename = db.transaction(() => {
    db.prepare(
      "UPDATE committees SET name = ?, is_active = ?, sort_order = ? WHERE id = ?",
    ).run(
      parsed.data.name,
      parsed.data.is_active ?? existing.is_active,
      parsed.data.sort_order ?? existing.sort_order,
      numeric,
    );
    if (parsed.data.clear_notice) setCommitteeNotice(parsed.data.name, "", "");
    if (parsed.data.name !== existing.name) {
      // Keep every delegate attached to the renamed committee.
      db.prepare("UPDATE delegates SET committee = ? WHERE committee = ?").run(
        parsed.data.name,
        existing.name,
      );
    }
  });
  rename();
  const committee = db
    .prepare("SELECT * FROM committees WHERE id = ?")
    .get(numeric) as Committee;
  logAudit(
    auth.session.adminId,
    "COMMITTEE_UPDATE",
    `${existing.name} → ${parsed.data.name}`,
  );
  return ok({ committee });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid committee.");
  const db = getDb();
  const committee = db
    .prepare("SELECT * FROM committees WHERE id = ?")
    .get(numeric) as Committee | undefined;
  if (!committee) return fail("Committee not found.", 404);
  const used = db
    .prepare("SELECT COUNT(*) AS c FROM delegates WHERE committee = ?")
    .get(committee.name) as { c: number };
  if (used.c > 0) {
    return fail(
      `This committee has ${used.c} delegate${used.c === 1 ? "" : "s"}. Move or rename them before deleting it.`,
      409,
    );
  }
  db.prepare("DELETE FROM committees WHERE id = ?").run(numeric);
  logAudit(
    auth.session.adminId,
    "COMMITTEE_DELETE",
    committee.name,
  );
  return ok({ ok: true });
}
