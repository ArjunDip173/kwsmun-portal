import { logAudit, requireApiAdmin } from "@/lib/auth";
import { eventSheets } from "@/lib/event-export";
import { kathmanduNow } from "@/lib/time";
import { buildWorkbook } from "@/lib/xlsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The whole event in one Excel file, for reading afterwards. Master Admin only. */
export async function GET() {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const file = buildWorkbook(eventSheets());
  logAudit(auth.session.adminId, "DATA_EXPORT", "Excel workbook of all event data");
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="KWSMUN7-event-data-${kathmanduNow().date}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
