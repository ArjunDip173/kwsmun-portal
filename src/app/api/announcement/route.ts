import { getActiveAnnouncement } from "@/lib/settings";
import { ok } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const announcement = getActiveAnnouncement();
  return ok(
    {
      active: Boolean(announcement),
      message: announcement?.message ?? "",
      updatedAt: announcement?.updated_at ?? null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
