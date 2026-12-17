import fs from "node:fs";
import { adminUsesDefaultPassword, getAdminSession, getDelegateSession } from "@/lib/auth";
import { getDelegateByCode } from "@/lib/delegates";
import { ensureGatePass } from "@/lib/pass";
import { passPath } from "@/lib/paths";
import { fail } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const admin = await getAdminSession();
  const delegateSession = await getDelegateSession();
  // Scanner volunteers read passes with the camera; they never need to download one.
  const staff =
    admin && admin.role !== "SCANNER_ADMIN" && !adminUsesDefaultPassword(admin.adminId);
  // Everyone else, scanner volunteers included, may only open their own pass.
  if (!staff && delegateSession?.code !== code) {
    return fail("Not authorised to view this gate pass.", 401);
  }

  const delegate = getDelegateByCode(code);
  if (!delegate) return fail("Delegate not found.", 404);

  try {
    const target = await ensureGatePass(delegate);
    const buffer = fs.readFileSync(target);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `${new URL(request.url).searchParams.has("download") ? "attachment" : "inline"}; filename="${delegate.delegate_code.replace(/[^A-Za-z0-9_-]/g, "-")}-GatePass.png"`,
        "Cache-Control": "private, no-store",
        "Content-Length": String(buffer.byteLength),
      },
    });
  } catch (error) {
    console.error("Gate pass render failed:", error, passPath(delegate.delegate_code));
    return fail("Could not render the gate pass. Try regenerating it.", 500);
  }
}
