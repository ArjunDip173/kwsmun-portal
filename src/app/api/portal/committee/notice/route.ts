import { logAudit, requireApiBoard } from "@/lib/auth";
import { setCommitteeNotice } from "@/lib/committee";
import { committeeNoticeSchema } from "@/lib/validation";
import { fail, ok, readJson } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The notice the delegates of this committee see on their portal home. */
export async function POST(request: Request) {
  const auth = await requireApiBoard();
  if (!auth.ok) return auth.response;
  const parsed = committeeNoticeSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message || "Invalid notice.");
  const by = `${auth.person.portfolio} ${auth.person.full_name}`;
  setCommitteeNotice(auth.person.committee, parsed.data.notice, by);
  logAudit(null, "COMMITTEE_NOTICE", `${auth.person.committee} · ${by}`);
  return ok({ ok: true });
}
