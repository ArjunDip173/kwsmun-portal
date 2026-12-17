import { requireApiBoard } from "@/lib/auth";
import { committeeMembers, markRollCall } from "@/lib/committee";
import { getActiveDay } from "@/lib/settings";
import { rollCallSchema } from "@/lib/validation";
import { fail, ok, readJson, searchParam } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { headers: { "Cache-Control": "no-store" } };

export async function GET(request: Request) {
  const auth = await requireApiBoard();
  if (!auth.ok) return auth.response;
  const day = Number(searchParam(request, "day"));
  const session = Number(searchParam(request, "session"));
  return ok(
    {
      members: committeeMembers(
        auth.person.committee,
        [1, 2, 3].includes(day) ? day : getActiveDay(),
        Number.isInteger(session) && session >= 1 && session <= 6 ? session : 1,
      ),
    },
    NO_STORE,
  );
}

export async function POST(request: Request) {
  const auth = await requireApiBoard();
  if (!auth.ok) return auth.response;
  const parsed = rollCallSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail("That roll call could not be read.");
  const { day, session, marks } = parsed.data;
  const saved = markRollCall(
    auth.person.committee,
    day,
    session,
    marks,
    `${auth.person.portfolio} ${auth.person.full_name}`,
  );
  if (!saved) return fail("Those delegates are not in your committee.", 403);
  return ok({ saved }, NO_STORE);
}
