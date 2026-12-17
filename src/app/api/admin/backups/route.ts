import fs from "node:fs";
import { requireApiAdmin, logAudit } from "@/lib/auth";
import { createBackup, listBackups, getDb } from "@/lib/db";
import { DATABASE_PATH, PASSES_DIR } from "@/lib/paths";
import { fail, ok } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = getDb();
  const counts = {
    delegates: (db.prepare("SELECT COUNT(*) AS c FROM delegates").get() as { c: number }).c,
    attendance: (db.prepare("SELECT COUNT(*) AS c FROM gate_attendance").get() as { c: number }).c,
    meals: (db.prepare("SELECT COUNT(*) AS c FROM meal_vouchers").get() as { c: number }).c,
    passes: fs.existsSync(PASSES_DIR)
      ? fs.readdirSync(PASSES_DIR).filter((f) => f.endsWith(".png")).length
      : 0,
  };
  return ok(
    {
      backups: listBackups(),
      dbSize: fs.existsSync(DATABASE_PATH) ? fs.statSync(DATABASE_PATH).size : 0,
      counts,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST() {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  try {
    const backup = createBackup("manual");
    logAudit(
      auth.session.adminId,
      "BACKUP_CREATE",
      backup.name,
    );
    return ok({ backup }, { status: 201 });
  } catch (error) {
    console.error("Backup failed:", error);
    return fail("Could not create a backup snapshot.", 500);
  }
}
