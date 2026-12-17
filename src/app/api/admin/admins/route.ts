import { createAdmin, logAudit, requireApiAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { adminSchema } from "@/lib/validation";
import { weakPasswordReason } from "@/lib/passwords";
import { fail, ok, readJson } from "@/lib/api";
import type { PublicAdmin } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const admins = getDb()
    .prepare(
      "SELECT id, username, full_name, role, scanner_type, person_id, created_at FROM admins ORDER BY created_at ASC",
    )
    .all() as PublicAdmin[];
  return ok({ admins }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const parsed = adminSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid admin details.");
  }
  const weak = weakPasswordReason(parsed.data.password, parsed.data.username);
  if (weak) return fail(weak);
  const db = getDb();
  const duplicate = db
    .prepare("SELECT id FROM admins WHERE lower(username) = lower(?)")
    .get(parsed.data.username);
  if (duplicate) return fail("That username is already taken.", 409);
  if (parsed.data.role === "SCANNER_ADMIN" && !parsed.data.scanner_type) {
    return fail("Choose a scanner type for scanner accounts.");
  }
  try {
    const result = createAdmin({
      username: parsed.data.username,
      password: parsed.data.password,
      fullName: parsed.data.full_name,
      role: parsed.data.role,
      scannerType: parsed.data.scanner_type,
    });
    const admin = db
      .prepare(
        "SELECT id, username, full_name, role, scanner_type, created_at FROM admins WHERE id = ?",
      )
      .get(Number(result.lastInsertRowid)) as PublicAdmin;
    logAudit(
      auth.session.adminId,
      "ADMIN_CREATE",
      `${admin.username} · ${admin.role}`,
    );
    return ok({ admin }, { status: 201 });
  } catch (error) {
    console.error("Create admin failed:", error);
    return fail("Could not create the admin account.", 500);
  }
}
