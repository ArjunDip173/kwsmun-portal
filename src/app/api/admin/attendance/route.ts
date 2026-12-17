import { requireApiAdmin } from "@/lib/auth";
import { getActiveDay } from "@/lib/settings";
import { attendanceForDay, quorumForDay } from "@/lib/reports";
import { countDelegates } from "@/lib/delegates";
import { rollCallSummaries } from "@/lib/committee";
import { ok, searchParam } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const requested = Number(searchParam(request, "day"));
  const day = [1, 2, 3].includes(requested) ? requested : getActiveDay();
  return ok(
    {
      day,
      activeDay: getActiveDay(),
      attendance: attendanceForDay(day),
      quorum: quorumForDay(day),
      rollCalls: rollCallSummaries(day),
      counts: countDelegates(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
