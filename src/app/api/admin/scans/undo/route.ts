import { requireApiAdmin } from "@/lib/auth";
import { undoScan, type UndoRequest } from "@/lib/undo";
import { fail, ok, readJson } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as Partial<UndoRequest> & { dayNumber?: number } | null;
  if (!body?.kind || !Number.isInteger(Number(body.delegateId))) return fail("Invalid undo request.");
  const { session } = auth;
  const station = { GATE: "GATE", MEAL: "CATERING", HOSTEL: "HOSTEL" }[body.kind as string];
  if (!station) return fail("Invalid undo request.");
  if (session.role === "SCANNER_ADMIN" && session.scannerType !== station) {
    return fail("This scanner account is assigned to another station.", 403);
  }
  const result = undoScan(
    { ...body, delegateId: Number(body.delegateId), dayNumber: Number(body.dayNumber) } as UndoRequest,
    session.adminId,
  );
  return result.ok ? ok(result) : fail(result.error, 409);
}
