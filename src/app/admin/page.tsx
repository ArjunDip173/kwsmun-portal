import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Mail,
  MapPin,
  QrCode,
  ScanLine,
  Send,
  TriangleAlert,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { AnnouncementControl } from "@/components/admin/AnnouncementControl";
import { requireAdminPage } from "@/lib/auth";
import {
  dashboardCounters,
  quorumForDay,
  recentAuditLogs,
} from "@/lib/reports";
import { getActiveDay, getAnnouncement } from "@/lib/settings";
import {
  conferenceDayInfo,
  formatTime12,
  kathmanduNow,
  liveEvent,
  nextEvent,
} from "@/lib/time";
import { mealStats } from "@/lib/meals";
import { getDb } from "@/lib/db";
import { MEAL_LABELS, type MealType } from "@/lib/constants";
import type { ScheduleEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Overview" };

export default async function AdminOverviewPage() {
  const session = await requireAdminPage(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  const activeDay = getActiveDay();
  const dayInfo = conferenceDayInfo(activeDay);
  const now = kathmanduNow();
  const counters = dashboardCounters();
  const events = getDb()
    .prepare(
      "SELECT * FROM schedule_events WHERE day_number = ? ORDER BY start_time ASC",
    )
    .all(activeDay) as ScheduleEvent[];
  const live = liveEvent(events, activeDay, now);
  const next = nextEvent(events, activeDay, now);
  const quorum = quorumForDay(activeDay);
  const stats = mealStats(activeDay);
  const audit = recentAuditLogs(6);
  const announcement = getAnnouncement();

  const attendancePercent =
    counters.delegates > 0
      ? Math.round((counters.presentToday / counters.delegates) * 100)
      : 0;

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">
            Conference control · Day {activeDay} · {dayInfo.weekday}, {dayInfo.label}
          </p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Good to see you, {session.name.split(/\s+/)[0]}.
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            A live view of today&apos;s delegate movement, meals and sessions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/delegates" className="btn-primary btn-sm">
            <Users className="h-3.5 w-3.5" />
            Add person
          </Link>
          <Link href="/admin/scanner/gate" className="btn-secondary btn-sm">
            <ScanLine className="h-3.5 w-3.5" />
            Open scanners
          </Link>
          <Link href="/admin/emails" className="btn-secondary btn-sm">
            <Mail className="h-3.5 w-3.5" />
            Email centre
          </Link>
        </div>
      </header>

      {/* Live / next */}
      <div className="grid gap-3 md:grid-cols-2">
        <div
          className={`rounded-2xl border p-5 ${
            live
              ? "border-cyan-brand/60 bg-cyan-brand/[0.06]"
              : "border-line bg-surface"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="eyebrow">On the floor now</p>
            {live ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-brand/25 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-cyan-brand">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-brand opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-brand" />
                </span>
                Live
              </span>
            ) : (
              <span className="pill bg-mist text-muted">Between sessions</span>
            )}
          </div>
          {live ? (
            <>
              <h2 className="mt-2.5 text-[22px] font-bold tracking-tight text-primary">
                {live.title}
              </h2>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="h-3.5 w-3.5" />
                  {formatTime12(live.start_time)} – {formatTime12(live.end_time)}
                </span>
                {live.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {live.location}
                  </span>
                )}
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-[13px] leading-6 text-muted">
              No session is running at {formatTime12(now.time)}. The next item on
              the Day {activeDay} agenda is below.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="eyebrow">Up next</p>
            <span className="pill bg-cream text-amber-300">
              <CalendarDays className="h-3 w-3" />
              {dayInfo.label}
            </span>
          </div>
          {next ? (
            <>
              <h2 className="mt-2.5 text-[22px] font-bold tracking-tight text-primary">
                {next.title}
              </h2>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="h-3.5 w-3.5" />
                  {formatTime12(next.start_time)}
                </span>
                {next.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {next.location}
                  </span>
                )}
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-[13px] leading-6 text-muted">
              Today&apos;s agenda is complete. Review the final headcount and
              close the day from Hostel & curfew.
            </p>
          )}
        </div>
      </div>

      {/* Counters */}
      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {[
          {
            label: "Delegates",
            value: counters.delegates,
            detail: `${counters.residential} residential`,
            icon: Users,
            tone: "bg-mist text-cyan-brand",
          },
          {
            label: "Checked in today",
            value: counters.presentToday,
            detail: `${attendancePercent}% of delegates`,
            icon: CheckCircle2,
            tone: "bg-emerald-brand/10 text-emerald-400",
          },
          {
            label: "Meals claimed",
            value: counters.mealsClaimed,
            detail: `of ${counters.mealsTotal} vouchers`,
            icon: UtensilsCrossed,
            tone: "bg-cyan-pale text-cyan-brand",
          },
          {
            label: "In hostel",
            value: counters.hostelInside,
            detail: `of ${counters.residential} residential`,
            icon: BedDouble,
            tone: "bg-cream text-amber-300",
          },
        ].map((card) => (
          <div key={card.label} className="card p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  {card.label}
                </p>
                <p className="mt-1.5 text-[28px] font-extrabold leading-none tracking-tight text-primary">
                  {card.value}
                </p>
                <p className="mt-1.5 text-[10.5px] text-subtle">{card.detail}</p>
              </div>
              <span className={`grid h-9 w-9 place-items-center rounded-xl ${card.tone}`}>
                <card.icon className="h-4 w-4" />
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-4">
          {/* Today's agenda */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <p className="eyebrow">Day {activeDay} · {dayInfo.label}</p>
                <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                  Today&apos;s running order
                </h2>
              </div>
              <Link
                href="/admin/schedule"
                className="text-[12px] font-semibold text-cyan-brand hover:underline"
              >
                Edit schedule
              </Link>
            </div>
            <div className="divide-y divide-line">
              {events.map((event) => {
                const isLive = live?.id === event.id;
                const isPast = formatTime12(event.end_time) < formatTime12(now.time);
                return (
                  <div
                    key={event.id}
                    className={`flex items-start gap-3 px-5 py-3 ${
                      isLive ? "bg-cyan-brand/[0.06]" : ""
                    }`}
                  >
                    <div className="w-[66px] shrink-0">
                      <p className="text-[11.5px] font-bold text-primary">
                        {formatTime12(event.start_time)}
                      </p>
                      <p className="text-[10px] text-subtle">
                        {formatTime12(event.end_time)}
                      </p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] font-semibold text-primary">
                          {event.title}
                        </p>
                        {isLive && (
                          <span className="pill bg-cyan-brand/25 text-cyan-brand">
                            Live
                          </span>
                        )}
                        {event.category === "MEAL" && (
                          <span className="pill bg-emerald-brand/10 text-emerald-300">
                            Meal
                          </span>
                        )}
                      </div>
                      {event.location && (
                        <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-subtle">
                          <MapPin className="h-3 w-3" />
                          {event.location}
                        </p>
                      )}
                    </div>
                    {isPast && !isLive && (
                      <span className="pill shrink-0 bg-mist text-subtle">
                        Done
                      </span>
                    )}
                  </div>
                );
              })}
              {events.length === 0 && (
                <p className="px-5 py-10 text-center text-[12.5px] text-subtle">
                  No events scheduled for today.
                </p>
              )}
            </div>
          </section>

          {/* Meals */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <p className="eyebrow">Catering</p>
                <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                  Meal service today
                </h2>
              </div>
              <Link
                href="/admin/meals"
                className="text-[12px] font-semibold text-cyan-brand hover:underline"
              >
                Meal console
              </Link>
            </div>
            <div className="grid gap-3 p-5 sm:grid-cols-3">
              {(Object.keys(stats) as MealType[]).map((meal) => {
                const item = stats[meal];
                if (!item.event && item.total === 0) return null;
                const percent =
                  item.total > 0 ? Math.round((item.claimed / item.total) * 100) : 0;
                return (
                  <div key={meal} className="rounded-xl border border-line p-3.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
                        {MEAL_LABELS[meal]}
                      </p>
                      {item.open ? (
                        <span className="pill bg-emerald-brand/10 text-emerald-300">
                          Open
                        </span>
                      ) : (
                        <span className="pill bg-mist text-subtle">
                          {item.claimed >= item.total && item.total > 0
                            ? "Done"
                            : "Closed"}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-[24px] font-extrabold leading-none tracking-tight text-primary">
                      {item.claimed}
                      <span className="text-[13px] font-semibold text-subtle">
                        /{item.total}
                      </span>
                    </p>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-mist">
                      <div
                        className="h-full rounded-full bg-cyan-brand"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[10px] text-subtle">
                      {item.remaining} remaining
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Quorum */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <p className="eyebrow">Committee quorum</p>
                <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                  Who has arrived today
                </h2>
              </div>
              <Link
                href="/admin/attendance"
                className="text-[12px] font-semibold text-cyan-brand hover:underline"
              >
                Full report
              </Link>
            </div>
            <div className="divide-y divide-line">
              {quorum.slice(0, 5).map((row) => (
                <div key={row.committee} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-semibold text-primary">
                      {row.committee}
                    </p>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-mist">
                      <div
                        className={`h-full rounded-full ${
                          row.meetsSimple ? "bg-emerald-brand" : "bg-cyan-brand"
                        }`}
                        style={{ width: `${row.percentage}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[12px] font-bold text-primary">
                      {row.present}/{row.total}
                    </p>
                    <p className="text-[9.5px] text-subtle">
                      simple {row.simpleMajority}
                    </p>
                  </div>
                </div>
              ))}
              {quorum.length === 0 && (
                <p className="px-5 py-8 text-center text-[12px] text-subtle">
                  No committees configured yet.
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <AnnouncementControl
            initialActive={Boolean(announcement?.is_active)}
            initialMessage={announcement?.message ?? ""}
          />

          <section className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Email dispatch</p>
                <h2 className="mt-1 text-[18px] font-bold tracking-tight text-primary">
                  {counters.emailsSent}/{counters.people} sent
                </h2>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-mist text-cyan-brand">
                <Send className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-mist">
              <div
                className="h-full rounded-full bg-navy-950"
                style={{
                  width: `${
                    counters.people > 0
                      ? Math.round((counters.emailsSent / counters.people) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="mt-2 text-[11.5px] text-muted">
              {counters.emailsUnsent > 0
                ? `${counters.emailsUnsent} people still need their gate pass email.`
                : "Everyone has received their welcome email."}
            </p>
            <Link href="/admin/emails" className="btn-secondary btn-sm mt-3 w-full">
              Open dispatch centre
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <p className="eyebrow">Recent activity</p>
              <h2 className="mt-1 text-[18px] font-bold tracking-tight text-primary">
                Audit trail
              </h2>
            </div>
            <div className="divide-y divide-line">
              {audit.map((row) => (
                <div key={row.id} className="flex items-start gap-2.5 px-4 py-2.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-brand" />
                  <div className="min-w-0">
                    <p className="text-[11.5px] font-semibold text-primary">
                      {row.action_type.replaceAll("_", " ").toLowerCase()}
                    </p>
                    <p className="truncate text-[10.5px] text-subtle">
                      {row.target_info || row.admin_name || "—"}
                    </p>
                  </div>
                </div>
              ))}
              {audit.length === 0 && (
                <p className="px-4 py-6 text-center text-[11px] text-subtle">
                  Activity will appear here.
                </p>
              )}
            </div>
          </section>

          <div className="grid grid-cols-3 gap-2">
            {[
              { href: "/admin/scanner/gate", label: "Gate", icon: QrCode },
              { href: "/admin/scanner/meals", label: "Meals", icon: UtensilsCrossed },
              { href: "/admin/scanner/hostel", label: "Hostel", icon: BedDouble },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="card flex flex-col items-center gap-2 p-4 transition hover:border-cyan-brand/50"
              >
                <item.icon className="h-5 w-5 text-cyan-brand" />
                <span className="text-[10.5px] font-semibold text-secondary">
                  {item.label}
                </span>
              </Link>
            ))}
          </div>

          {counters.emailsUnsent > 0 && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-400/[0.08] px-4 py-3.5">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <p className="text-[11px] leading-5 text-amber-300">
                {counters.emailsUnsent} welcome emails are still queued. Send them
                from Email dispatch before delegates travel.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
