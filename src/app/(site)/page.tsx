import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  MapPin,
  Radio,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
  Users,
} from "lucide-react";
import { ScheduleBoard } from "@/components/ScheduleBoard";
import { getDb } from "@/lib/db";
import { getActiveDay, getSettings } from "@/lib/settings";
import {
  conferenceDayInfo,
  formatTime12,
  kathmanduNow,
  liveEvent,
  nextEvent,
} from "@/lib/time";
import { getCommitteesList, countDelegates } from "@/lib/delegates";
import type { Resource, ScheduleEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

function EventHighlights({
  activeDay,
  events,
}: {
  activeDay: number;
  events: ScheduleEvent[];
}) {
  const now = kathmanduNow();
  const live = liveEvent(events, activeDay, now);
  const next = nextEvent(events, activeDay, now);
  const dayInfo = conferenceDayInfo(activeDay);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="card p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow">Happening now</p>
          {live ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-pale px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-cyan-brand">
              <Radio className="h-3 w-3" /> Live
            </span>
          ) : (
            <span className="pill bg-mist text-muted">Quiet</span>
          )}
        </div>
        {live ? (
          <>
            <h3 className="mt-3 text-[18px] font-bold tracking-tight text-primary">
              {live.title}
            </h3>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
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
          <>
            <h3 className="mt-3 text-[18px] font-bold tracking-tight text-primary">
              Nothing running right now
            </h3>
            <p className="mt-1.5 text-[12.5px] leading-5 text-muted">
              Check the full Day {activeDay} agenda below. Sessions resume at the
              next listed time.
            </p>
          </>
        )}
      </div>

      <div className="card p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow">Up next</p>
          <span className="pill bg-cream text-amber-300">Day {activeDay}</span>
        </div>
        {next ? (
          <>
            <h3 className="mt-3 text-[18px] font-bold tracking-tight text-primary">
              {next.title}
            </h3>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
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
          <p className="mt-3 text-[13px] leading-6 text-muted">
            That is a wrap for {dayInfo.label}. Tomorrow starts fresh — check the
            Day {activeDay === 3 ? 1 : activeDay + 1} agenda.
          </p>
        )}
      </div>
    </div>
  );
}

export default async function HomePage() {
  const db = getDb();
  const activeDay = getActiveDay();
  const settings = getSettings();
  const dayInfo = conferenceDayInfo(activeDay);
  const events = db
    .prepare("SELECT * FROM schedule_events ORDER BY day_number, start_time")
    .all() as ScheduleEvent[];
  const resources = db
    .prepare("SELECT * FROM resources ORDER BY uploaded_at DESC LIMIT 3")
    .all() as Resource[];
  const committees = getCommitteesList(false);
  const counts = countDelegates();
  const todayEvents = events.filter((event) => event.day_number === activeDay);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/[0.07] text-white">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <svg
            className="absolute -right-24 -top-28 h-[520px] w-[520px] opacity-[0.07]"
            viewBox="0 0 400 400"
            fill="none"
          >
            <circle cx="200" cy="200" r="70" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="200" cy="200" r="120" stroke="#FFFFFF" strokeWidth="1.2" />
            <circle cx="200" cy="200" r="170" stroke="#FFFFFF" strokeWidth="1" />
            <circle cx="200" cy="200" r="220" stroke="#FFFFFF" strokeWidth="0.8" />
          </svg>
        </div>

        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:pb-24">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-cyan-brand backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              Kathmandu World School · 7th Edition
            </div>
            <h1 className="mt-6 text-[56px] font-extrabold leading-[0.9] tracking-[-0.045em] sm:text-[88px] lg:text-[108px]">
              KWSMUN
              <span className="ml-2 text-cyan-brand sm:ml-4">7.0</span>
            </h1>
            <p className="mt-5 max-w-xl text-[17px] leading-7 text-white/65 sm:text-[19px]">
              Three days of diplomacy, debate and community at Kathmandu World
              School. December 18–20, 2026.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-4 py-2 text-[12px] font-semibold text-primary backdrop-blur">
                <CalendarDays className="h-3.5 w-3.5 text-cyan-brand" />
                Dec 18–20, 2026
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-[12px] font-semibold text-white/70">
                <MapPin className="h-3.5 w-3.5" />
                Kathmandu, Nepal
              </span>
            </div>
            <div className="mt-9 flex flex-col gap-2.5 sm:flex-row">
              <Link href="/portal/login" className="btn-accent px-6 py-3">
                Open Delegate Portal
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/schedule"
                className="btn border border-white/20 bg-white/[0.06] px-6 py-3 text-white hover:bg-white/[0.12]"
              >
                View full schedule
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-[11.5px] text-white/50">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-cyan-brand" />
                Offline-first, self-hosted
              </span>
              <span className="inline-flex items-center gap-2">
                <Users className="h-4 w-4 text-cyan-brand" />
                {counts.total} delegates on the portal
              </span>
            </div>
          </div>

          <div className="animate-scale-in rounded-3xl border border-white/10 bg-white/[0.035] p-5 shadow-2xl backdrop-blur-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-brand">
                  Today at the conference
                </p>
                <p className="mt-2 text-[24px] font-bold tracking-tight text-white">
                  Day {activeDay} · {dayInfo.label}
                </p>
              </div>
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-cyan-brand">
                <CalendarDays className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-5 space-y-2">
              {todayEvents.slice(0, 4).map((event) => (
                <div
                  key={event.id}
                  className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.04] px-3 py-2.5"
                >
                  <span className="w-[58px] shrink-0 font-mono text-[10.5px] font-semibold text-cyan-brand">
                    {formatTime12(event.start_time)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-white/85">
                    {event.title}
                  </span>
                </div>
              ))}
              {todayEvents.length === 0 && (
                <p className="rounded-xl border border-white/10 px-3 py-6 text-center text-[12px] text-white/50">
                  Agenda for this day is being finalised.
                </p>
              )}
            </div>
            <Link
              href="/schedule"
              className="mt-5 flex items-center justify-between rounded-xl border border-white/10 px-3.5 py-3 text-[12px] font-semibold text-white/70 transition hover:border-cyan-brand/40 hover:text-white"
            >
              See the whole day
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <section className="relative z-10 mx-auto -mt-7 max-w-7xl px-4 sm:px-6">
        <div className="stagger grid grid-cols-2 gap-2.5 rounded-3xl border border-white/[0.08] bg-surface/80 p-2.5 shadow-lift backdrop-blur-2xl sm:grid-cols-4">
          {[
            { label: "Delegates", value: String(counts.total), icon: Users },
            { label: "Committees", value: String(committees.length), icon: ShieldCheck },
            { label: "Conference days", value: "3", icon: CalendarDays },
            { label: "Residential", value: String(counts.residential), icon: Sparkles },
          ].map((stat) => (
            <div
              key={stat.label}
              className="flex items-center gap-3 rounded-2xl px-4 py-3.5"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-mist text-cyan-brand">
                <stat.icon className="h-[18px] w-[18px]" />
              </span>
              <div>
                <p className="text-[19px] font-bold leading-none tracking-tight text-primary">
                  {stat.value}
                </p>
                <p className="mt-1 text-[11px] font-medium text-muted">
                  {stat.label}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Today / schedule */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">Live agenda</p>
            <h2 className="section-title mt-2">Today at KWSMUN</h2>
            <p className="mt-2 max-w-xl text-[14px] leading-6 text-muted">
              The board opens on the conference day currently in progress. Use
              the day tabs to jump ahead.
            </p>
          </div>
          <Link href="/schedule" className="btn-secondary btn-sm self-start sm:self-auto">
            Full 3-day schedule
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-7">
          <EventHighlights activeDay={activeDay} events={events} />
        </div>

        <div className="mt-8">
          <ScheduleBoard events={events} defaultDay={activeDay} />
        </div>
      </section>

      {/* Feature cards */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="eyebrow">Event operations</p>
          <h2 className="section-title mt-2">Everything delegates need, in one place</h2>
          <div className="stagger mt-8 grid gap-3 md:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: "One gate pass, three days",
                body: "Every delegate gets a branded PNG pass with a cryptographic QR code. One scan marks attendance for the day and feeds the committee quorum board.",
              },
              {
                icon: UtensilsCrossed,
                title: "Time-locked meal vouchers",
                body: "Vouchers unlock exactly 30 minutes before each meal. A live ticking clock and animated screen border make screenshots useless.",
              },
              {
                icon: Clock3,
                title: "Hostel anti-passback",
                body: "Residential entry and exit scans are checked against current status, with a curfew headcount that shows exactly who is still outside.",
              },
            ].map((feature) => (
              <div key={feature.title} className="card p-6">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-navy-950 text-cyan-brand">
                  <feature.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-[17px] font-bold tracking-tight text-primary">
                  {feature.title}
                </h3>
                <p className="mt-2 text-[13.5px] leading-6 text-muted">
                  {feature.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Committees */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">The floor</p>
            <h2 className="section-title mt-2">Committees in session</h2>
            <p className="mt-2 text-[14px] text-muted">
              Eight committees, one weekend of negotiation.
            </p>
          </div>
          <span className="pill bg-cream text-amber-300 self-start sm:self-auto">
            {committees.length} active
          </span>
        </div>
        <div className="stagger mt-7 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {committees.map((committee, index) => (
            <div
              key={committee.id}
              className="group flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-cyan-brand/50"
            >
              <span className="mt-0.5 font-mono text-[10.5px] font-bold text-faint">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <p className="text-[13px] font-semibold leading-5 text-primary">
                  {committee.name}
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-subtle">
                  <CheckCircle2 className="h-3 w-3 text-emerald-brand" />
                  In session
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Resources + CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="card p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="eyebrow">Prepare yourself</p>
                <h2 className="mt-2 text-[24px] font-bold tracking-tight text-primary">
                  Resources & campus info
                </h2>
              </div>
              <Link href="/resources" className="btn-secondary btn-sm">
                All resources
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-6 space-y-2">
              {resources.map((resource) => (
                <a
                  key={resource.id}
                  href={`/api/resources/${resource.id}`}
                  className="flex items-center justify-between gap-4 rounded-xl border border-line px-4 py-3.5 transition hover:border-cyan-brand/50 hover:bg-mist/50"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mist text-cyan-brand">
                      <Download className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-semibold text-primary">
                        {resource.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] text-subtle">
                        {resource.description || resource.file_name}
                      </span>
                    </span>
                  </span>
                  <Download className="h-4 w-4 shrink-0 text-faint" />
                </a>
              ))}
              {resources.length === 0 && (
                <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[12.5px] text-subtle">
                  Study guides and maps will appear here once uploaded.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl bg-navy-950 p-6 text-white sm:p-8">
            <div>
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-brand text-navy-950">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h2 className="mt-5 text-[24px] font-bold tracking-tight">
                Your pass, meals and hostel room.
              </h2>
              <p className="mt-2 text-[13.5px] leading-6 text-white/60">
                Sign in with the delegate ID and PIN from your welcome email.
                Everything unlocks automatically at the right time.
              </p>
            </div>
            <div className="mt-8 space-y-2">
              <Link href="/portal/login" className="btn-accent w-full py-3">
                Delegate sign in
                <ArrowRight className="h-4 w-4" />
              </Link>
              {settings.campus_wifi ? (
                <p className="text-center text-[11px] text-white/35">
                  Wi-Fi: {settings.campus_wifi}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
