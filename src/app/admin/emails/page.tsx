import { EmailCentre } from "@/components/admin/EmailCentre";
import { requireAdminPage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { publicSettings } from "@/lib/settings";
import { PERSON_ORDER } from "@/lib/delegates";
import type { PersonType } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Email Dispatch" };

export default async function AdminEmailsPage({
  searchParams,
}: {
  searchParams: Promise<{ delegate?: string }>;
}) {
  const session = await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  const rows = getDb()
    .prepare(
      `SELECT id, delegate_code, full_name, email, email_sent, email_sent_at, person_type
       FROM delegates ORDER BY ${PERSON_ORDER()}`,
    )
    .all() as Array<{
    id: number;
    delegate_code: string;
    full_name: string;
    email: string;
    email_sent: number;
    email_sent_at: string | null;
    person_type: PersonType;
  }>;
  // The "Email" button on a delegate links here with ?delegate=<id>.
  const wanted = Number((await searchParams).delegate);
  return (
    <EmailCentre
      initialRows={rows}
      initialSettings={publicSettings()}
      canManageSmtp={session.role === "MASTER_ADMIN"}
      initialSelectedId={rows.some((row) => row.id === wanted) ? wanted : undefined}
    />
  );
}
