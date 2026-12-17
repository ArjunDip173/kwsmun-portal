import { AdminShell } from "@/components/admin/AdminShell";
import { requireAdminPage } from "@/lib/auth";
import { getActiveDay } from "@/lib/settings";
import { conferenceDayInfo } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdminPage();
  const activeDay = getActiveDay();
  return (
    <AdminShell
      name={session.name}
      role={session.role}
      scannerType={session.scannerType}
      activeDay={activeDay}
      dayLabel={conferenceDayInfo(activeDay).label}
    >
      {children}
    </AdminShell>
  );
}
