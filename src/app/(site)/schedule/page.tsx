import { ScheduleBoard } from "@/components/ScheduleBoard";
import { getDb } from "@/lib/db";
import { getActiveDay } from "@/lib/settings";
import type { ScheduleEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Conference Schedule" };

export default function SchedulePage() {
  const events = getDb()
    .prepare("SELECT * FROM schedule_events ORDER BY day_number, start_time")
    .all() as ScheduleEvent[];
  const activeDay = getActiveDay();

  return (
    <div>
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="eyebrow">December 18–20, 2026</p>
          <h1 className="mt-2 text-[40px] font-extrabold tracking-[-0.035em] text-primary sm:text-[56px]">
            Conference schedule
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-muted">
            The full three-day agenda. The board opens on today&apos;s conference
            day and highlights sessions that are live right now.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <ScheduleBoard events={events} defaultDay={activeDay} />
        <div className="mt-8 rounded-2xl border border-line bg-surface px-5 py-4">
          <p className="text-[12.5px] leading-6 text-muted">
            <span className="font-semibold text-primary">Meal note:</span> meal
            vouchers in the delegate portal unlock exactly 30 minutes before the
            scheduled start time. Residential participants see breakfast, lunch and
            dinner; non-residential participants see breakfast and lunch.
          </p>
        </div>
      </section>
    </div>
  );
}
