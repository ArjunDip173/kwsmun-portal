import { BackupManager } from "@/components/admin/BackupManager";
import { requireAdminPage } from "@/lib/auth";
import { listBackups, getDb } from "@/lib/db";
import { DATABASE_PATH, PASSES_DIR } from "@/lib/paths";
import fs from "node:fs";

export const dynamic = "force-dynamic";
export const metadata = { title: "Data & Backups" };

export default async function BackupsPage() {
  await requireAdminPage(["MASTER_ADMIN"]);
  const db = getDb();
  const counts = {
    delegates: (db.prepare("SELECT COUNT(*) AS c FROM delegates").get() as { c: number }).c,
    attendance: (db.prepare("SELECT COUNT(*) AS c FROM gate_attendance").get() as { c: number }).c,
    meals: (db.prepare("SELECT COUNT(*) AS c FROM meal_vouchers").get() as { c: number }).c,
    passes: fs.existsSync(PASSES_DIR)
      ? fs.readdirSync(PASSES_DIR).filter((file) => file.endsWith(".png")).length
      : 0,
  };
  return (
    <BackupManager
      initialBackups={listBackups()}
      initialDbSize={fs.existsSync(DATABASE_PATH) ? fs.statSync(DATABASE_PATH).size : 0}
      counts={counts}
    />
  );
}
