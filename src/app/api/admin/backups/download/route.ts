import fs from "node:fs";
import path from "node:path";
import { requireApiAdmin, logAudit } from "@/lib/auth";
import { dumpDatabaseJson, getAllTables, getDb } from "@/lib/db";
import { backupPath, DATABASE_PATH, PASSES_DIR } from "@/lib/paths";
import { fail, readJson } from "@/lib/api";
import { encryptBackup, ENCRYPTED_BACKUP_EXTENSION } from "@/lib/backup-crypto";
import { PASSWORD_MIN } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Database downloads carry everything (personal details, medical notes, password
 * and PIN hashes), so they only ever leave the server sealed with a passphrase
 * (AES-256-GCM). The passphrase travels in the request body, never in the URL.
 */
export async function POST(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as {
    format?: string;
    file?: string;
    passphrase?: string;
  } | null;
  const passphrase = typeof body?.passphrase === "string" ? body.passphrase : "";
  if (passphrase.length < PASSWORD_MIN || passphrase.length > 200) {
    return fail(`Use a passphrase of at least ${PASSWORD_MIN} characters.`);
  }
  const format = body?.format || "sqlite";
  const stamp = new Date().toISOString().slice(0, 10);

  let plain: Buffer;
  let name: string;
  if (format === "json") {
    const dump = dumpDatabaseJson();
    const passes: Record<string, string> = {};
    if (fs.existsSync(PASSES_DIR)) {
      for (const file of fs.readdirSync(PASSES_DIR)) {
        if (!file.endsWith(".png")) continue;
        passes[file] = fs.readFileSync(path.join(PASSES_DIR, file)).toString("base64");
      }
    }
    plain = Buffer.from(JSON.stringify({ ...dump, passes }, null, 2), "utf8");
    name = `KWSMUN7-archive-${stamp}.json`;
  } else if (format === "backup") {
    const file = typeof body?.file === "string" ? body.file : "";
    if (!file.endsWith(".sqlite") || path.basename(file) !== file) {
      return fail("Invalid backup file.");
    }
    const target = backupPath(file);
    if (!fs.existsSync(target)) return fail("Backup not found.", 404);
    plain = fs.readFileSync(target);
    name = file;
  } else if (format === "sqlite") {
    // Checkpoint first so changes still in the write-ahead log are included.
    getDb().pragma("wal_checkpoint(TRUNCATE)");
    if (!fs.existsSync(DATABASE_PATH)) return fail("Database file not found.", 404);
    plain = fs.readFileSync(DATABASE_PATH);
    name = `kwsmun7-${stamp}.sqlite`;
  } else {
    return fail("Unknown download type.");
  }

  logAudit(
    auth.session.adminId,
    "BACKUP_ENCRYPTED_DOWNLOAD",
    format === "sqlite" ? `${name} · ${getAllTables().length} tables` : name,
  );
  const sealed = encryptBackup(plain, passphrase);
  return new Response(new Uint8Array(sealed), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${name.replace(/["\\\r\n]/g, "_")}${ENCRYPTED_BACKUP_EXTENSION}"`,
      "Content-Length": String(sealed.byteLength),
      "Cache-Control": "no-store",
    },
  });
}
