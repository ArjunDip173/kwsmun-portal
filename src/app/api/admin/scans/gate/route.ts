import { requireApiStation } from "@/lib/auth";
import { gateManualCheckIn, gateScan, redactForStation } from "@/lib/scans";
import { fail, ok, readJson } from "@/lib/api";
import { kathmanduNow } from "@/lib/time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiStation("GATE");
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as
    | { token?: string; delegateId?: number; dayNumber?: number; method?: string }
    | null;
  if (!body) return fail("Invalid scan request.");
  // During the conference the server's clock decides the day, so a scanner
  // left on the wrong day cannot record attendance against it. Outside the
  // event dates (rehearsals) the day chosen on the scanner is used.
  const liveDay = kathmanduNow().dayNumber;
  const dayNumber = liveDay ?? Number(body.dayNumber);
  if (![1, 2, 3].includes(dayNumber)) {
    return fail("Choose Day 1, 2 or 3 before scanning.");
  }

  if (typeof body.token === "string" && body.token.trim()) {
    const result = gateScan(body.token.trim(), auth.session.adminId, dayNumber, "QR_SCAN");
    return ok({ result: redactForStation(result, auth.session) });
  }
  if (body.delegateId) {
    const result = gateManualCheckIn(
      Number(body.delegateId),
      auth.session.adminId,
      dayNumber,
    );
    return ok({ result: redactForStation(result, auth.session) });
  }
  return fail("Scan a gate pass or choose a delegate from the lookup.");
}
