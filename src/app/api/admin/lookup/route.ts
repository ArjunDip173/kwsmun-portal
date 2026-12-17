import { requireApiAdmin } from "@/lib/auth";
import { lookupDelegates, publicDelegate, redactDelegate } from "@/lib/scans";
import { ok, searchParam } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (!auth.ok) return auth.response;
  const query = (searchParam(request, "q") || "").trim();
  if (query.length < 2) return ok({ delegates: [] });
  return ok(
    {
      delegates: lookupDelegates(query, 15).map((delegate) =>
        auth.session.role === "SCANNER_ADMIN"
          ? // Volunteers get an explicit list of fields, then the station's cut of it.
            redactDelegate(publicDelegate(delegate), auth.session.scannerType)
          : delegate,
      ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
