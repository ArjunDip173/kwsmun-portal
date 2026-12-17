import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { requireApiAdmin, logAudit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ensureDataDirectories, RESOURCES_DIR } from "@/lib/paths";
import { fail, ok } from "@/lib/api";
import type { Resource } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const resources = getDb()
    .prepare("SELECT * FROM resources ORDER BY uploaded_at DESC")
    .all() as Resource[];
  return ok({ resources }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return fail("Upload a file.");
  }
  const file = formData.get("file");
  if (!(file instanceof File)) return fail("Choose a file to upload.");
  if (file.size > 25 * 1024 * 1024) return fail("File is too large (max 25 MB).");
  const title =
    String(formData.get("title") || "").trim() || file.name.replace(/\.[^.]+$/, "");
  const description = String(formData.get("description") || "").trim();
  const category = String(formData.get("category") || "GENERAL").trim().toUpperCase();

  ensureDataDirectories();
  const extension = path.extname(file.name).slice(0, 12).replace(/[^.a-zA-Z0-9]/g, "");
  const storedName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${extension}`;
  const target = path.join(RESOURCES_DIR, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(target, buffer);

  const db = getDb();
  try {
    const result = db
      .prepare(
        `INSERT INTO resources
          (title, description, category, file_name, stored_name, mime_type, size_bytes, uploaded_at, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        title,
        description,
        category || "GENERAL",
        path.basename(file.name.replace(/\\/g, "/")),
        storedName,
        file.type || "application/octet-stream",
        buffer.byteLength,
        new Date().toISOString(),
        auth.session.name,
      );
    const resource = db
      .prepare("SELECT * FROM resources WHERE id = ?")
      .get(Number(result.lastInsertRowid)) as Resource;
    logAudit(
      auth.session.adminId,
      "RESOURCE_UPLOAD",
      `${resource.title} · ${resource.file_name}`,
    );
    return ok({ resource }, { status: 201 });
  } catch (error) {
    try {
      fs.unlinkSync(target);
    } catch {
      /* ignore */
    }
    console.error("Resource upload failed:", error);
    return fail("Could not save the uploaded resource.", 500);
  }
}
