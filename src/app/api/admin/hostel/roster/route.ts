import { requireApiAdmin } from "@/lib/auth";
import { hostelLogs, hostelRoster, hostelStats } from "@/lib/reports";
import { ok, searchParam } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const status = searchParam(request, "status");
  const filter =
    status === "IN" || status === "OUT" ? (status as "IN" | "OUT") : undefined;
  return ok(
    {
      roster: hostelRoster(filter),
      stats: hostelStats(),
      logs: hostelLogs(40),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
