import fs from "node:fs";
import { getDb } from "@/lib/db";
import { resourcePath } from "@/lib/paths";
import type { Resource } from "@/lib/types";
import { fail } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const numeric = Number(id);
  if (!Number.isInteger(numeric)) return fail("Invalid resource.", 400);
  const resource = getDb()
    .prepare("SELECT * FROM resources WHERE id = ?")
    .get(numeric) as Resource | undefined;
  if (!resource) return fail("Resource not found.", 404);
  const target = resourcePath(resource.stored_name);
  if (!fs.existsSync(target)) return fail("File is missing on disk.", 404);
  const buffer = fs.readFileSync(target);
  const safeName = resource.file_name.replace(/["\\\r\n]/g, "_");
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": resource.mime_type || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(
        resource.file_name,
      )}`,
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "public, max-age=300",
    },
  });
}
