import { RestoreButton } from "@/components/admin/RestoreButton";
import { requireAdminPage } from "@/lib/auth";
import { listDeleted } from "@/lib/trash";
import { formatDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { title: "Recently deleted" };

export default async function TrashPage() {
  await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  const rows = listDeleted();
  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">Safety net</p>
        <h2 className="text-[17px] font-bold tracking-tight text-primary">Recently deleted delegates</h2>
        <p className="mt-1 text-[11.5px] leading-5 text-muted">
          Deleted by mistake? Restore brings back the delegate with their ID, pass, PIN, meals and history.
        </p>
      </header>
      <div className="card divide-y divide-line">
        {rows.map((row) => (
          <div key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-[13px] font-semibold text-primary">{row.full_name}</p>
              <p className="text-[11px] text-subtle">
                {row.delegate_code} · deleted {formatDateTime(row.deleted_at)}
                {row.deleted_by_name ? ` by ${row.deleted_by_name}` : ""}
              </p>
            </div>
            <RestoreButton id={row.id} />
          </div>
        ))}
        {rows.length === 0 && <p className="px-4 py-10 text-center text-[12px] text-subtle">Nothing deleted.</p>}
      </div>
    </div>
  );
}
