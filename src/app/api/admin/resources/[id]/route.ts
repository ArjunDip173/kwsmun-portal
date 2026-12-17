import fs from "node:fs";
import { requireApiAdmin, logAudit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { resourcePath } from "@/lib/paths";
import { fail, ok, parseId } from "@/lib/api";
import type { Resource } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numeric = parseId(id);
  if (!numeric) return fail("Invalid resource.");
  const db = getDb();
  const resource = db
    .prepare("SELECT * FROM resources WHERE id = ?")
    .get(numeric) as Resource | undefined;
  if (!resource) return fail("Resource not found.", 404);
  db.prepare("DELETE FROM resources WHERE id = ?").run(numeric);
  try {
    fs.unlinkSync(resourcePath(resource.stored_name));
  } catch {
    /* missing file is fine */
  }
  logAudit(
    auth.session.adminId,
    "RESOURCE_DELETE",
    `${resource.title} · ${resource.file_name}`,
  );
  return ok({ ok: true });
}
