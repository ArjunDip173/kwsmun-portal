import { requireApiStation } from "@/lib/auth";
import { hostelManualAction, hostelScan, redactForStation } from "@/lib/scans";
import { fail, ok, readJson } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiStation("HOSTEL");
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as
    | { token?: string; delegateId?: number; mode?: "ENTRY" | "EXIT" }
    | null;
  if (!body) return fail("Invalid scan request.");
  if (body.mode !== "ENTRY" && body.mode !== "EXIT") {
    return fail("Choose ENTRY or EXIT mode first.");
  }

  if (typeof body.token === "string" && body.token.trim()) {
    return ok({
      result: redactForStation(
        hostelScan(body.token.trim(), auth.session.adminId, body.mode),
        auth.session,
      ),
    });
  }
  if (body.delegateId) {
    return ok({
      result: redactForStation(
        hostelManualAction(
          Number(body.delegateId),
          auth.session.adminId,
          body.mode,
        ),
        auth.session,
      ),
    });
  }
  return fail("Scan a hostel pass or choose someone who is residential.");
}
