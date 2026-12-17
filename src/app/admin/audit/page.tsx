import { requireAdminPage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit log" };

type Row = {
  id: number;
  timestamp: string;
  action_type: string;
  target_info: string;
  admin_name: string | null;
};

const ALERT_ACTIONS = new Set([
  "LOGIN_FAILED",
  "LOGIN_BLOCKED",
  "PORTAL_LOGIN_FAILED",
  "PORTAL_LOGIN_BLOCKED",
]);

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; security?: string }>;
}) {
  await requireAdminPage(["MASTER_ADMIN"]);
  const { q = "", security } = await searchParams;
  const term = q.trim().slice(0, 60);
  const securityOnly = security === "1";

  const where: string[] = [];
  const args: string[] = [];
  if (term) {
    where.push("(l.action_type LIKE ? OR l.target_info LIKE ? OR a.full_name LIKE ?)");
    const like = `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    args.push(like, like, like);
  }
  if (securityOnly) {
    where.push(
      "(l.action_type LIKE '%LOGIN%' OR l.action_type LIKE 'PIN_%' OR l.action_type LIKE 'PASSWORD%' OR l.action_type LIKE 'BACKUP%' OR l.action_type LIKE 'DATABASE%' OR l.action_type LIKE 'ARCHIVE%' OR l.action_type LIKE 'ADMIN_%')",
    );
  }
  const rows = getDb()
    .prepare(
      `SELECT l.id, l.timestamp, l.action_type, l.target_info, a.full_name AS admin_name
       FROM audit_logs l LEFT JOIN admins a ON a.id = l.admin_id
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY l.id DESC LIMIT 500`,
    )
    .all(...args) as Row[];
  const failures24h = (
    getDb()
      .prepare(
        "SELECT COUNT(*) AS c FROM audit_logs WHERE action_type IN ('LOGIN_FAILED','LOGIN_BLOCKED','PORTAL_LOGIN_FAILED','PORTAL_LOGIN_BLOCKED') AND timestamp > ?",
      )
      .get(new Date(Date.now() - 24 * 3600 * 1000).toISOString()) as { c: number }
  ).c;

  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">System</p>
        <h2 className="text-[17px] font-bold tracking-tight text-primary">Audit log</h2>
        <p className="mt-1 text-[11.5px] leading-5 text-muted">
          Who did what, newest first (last 500 entries). Failed sign-ins in the
          last 24 hours: <strong className={failures24h > 20 ? "text-alert" : "text-primary"}>{failures24h}</strong>.
        </p>
      </header>

      <form className="flex flex-wrap items-center gap-2" method="get">
        <input
          name="q"
          defaultValue={term}
          className="input max-w-xs"
          placeholder="Search action, delegate or admin"
        />
        <label className="flex items-center gap-2 text-[12px] text-muted">
          <input type="checkbox" name="security" value="1" defaultChecked={securityOnly} />
          Security events only
        </label>
        <button className="btn-secondary btn-sm" type="submit">Apply</button>
      </form>

      {/* Phones: one compact entry per row, since a four-column table does not fit. */}
      <ul className="card divide-y divide-line sm:hidden">
        {rows.map((row) => (
          <li key={row.id} className="space-y-1 px-4 py-3 text-[12px]">
            <div className="flex items-baseline justify-between gap-3">
              <span
                className={`min-w-0 break-all font-mono text-[11px] font-semibold ${
                  ALERT_ACTIONS.has(row.action_type) ? "text-alert" : "text-cyan-brand"
                }`}
              >
                {row.action_type}
              </span>
              <span className="shrink-0 text-[10.5px] text-subtle">{formatDateTime(row.timestamp)}</span>
            </div>
            <p className="text-primary">{row.admin_name || "—"}</p>
            {row.target_info && <p className="break-words text-muted">{row.target_info}</p>}
          </li>
        ))}
        {rows.length === 0 && (
          <li className="px-4 py-10 text-center text-[12px] text-subtle">No entries match.</li>
        )}
      </ul>

      <div className="card hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[640px] text-left text-[12px]">
          <thead className="text-[10px] uppercase tracking-[0.12em] text-subtle">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Who</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-line align-top">
                <td className="whitespace-nowrap px-4 py-2.5 text-muted">{formatDateTime(row.timestamp)}</td>
                <td className="px-4 py-2.5 text-primary">{row.admin_name || "—"}</td>
                <td className="px-4 py-2.5">
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      ALERT_ACTIONS.has(row.action_type) ? "text-alert" : "text-cyan-brand"
                    }`}
                  >
                    {row.action_type}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-muted break-words">{row.target_info}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-subtle">
                  No entries match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
