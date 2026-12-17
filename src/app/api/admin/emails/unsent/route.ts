import { requireApiAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ok } from "@/lib/api";
import { PERSON_ORDER } from "@/lib/delegates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const unsent = getDb()
    .prepare(
      `SELECT id, delegate_code, full_name, email, email_sent, email_sent_at, person_type
       FROM delegates WHERE email_sent = 0 ORDER BY ${PERSON_ORDER()}`,
    )
    .all() as Array<{
    id: number;
    delegate_code: string;
    full_name: string;
    email: string;
  }>;
  return ok({ unsent }, { headers: { "Cache-Control": "no-store" } });
}
