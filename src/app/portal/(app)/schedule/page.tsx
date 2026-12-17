import { notFound } from "next/navigation";
import { ScheduleBoard } from "@/components/ScheduleBoard";
import { AutoRefresh } from "@/components/AutoRefresh";
import { requireDelegatePage } from "@/lib/auth";
import { getDelegate } from "@/lib/delegates";
import { buildPortalStatus } from "@/lib/portal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Conference Agenda" };

export default async function PortalSchedulePage() {
  const session = await requireDelegatePage();
  const delegate = getDelegate(session.delegateId);
  if (!delegate) notFound();
  const status = buildPortalStatus(delegate);

  return (
    <div className="space-y-5">
      <AutoRefresh seconds={45} />
      <header>
        <p className="eyebrow">
          Day {status.activeDay} · {status.dayInfo.label}
        </p>
        <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
          Conference agenda
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          The board opens on the day currently in progress. Meal vouchers unlock
          30 minutes before each listed meal.
        </p>
      </header>
      <ScheduleBoard events={status.events} defaultDay={status.activeDay} />
    </div>
  );
}
