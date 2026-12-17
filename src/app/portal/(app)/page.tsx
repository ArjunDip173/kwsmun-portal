import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  Download,
  IdCard,
  KeyRound,
  MapPin,
  Megaphone,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UtensilsCrossed,
} from "lucide-react";
import { AutoRefresh } from "@/components/AutoRefresh";
import { QrCode } from "@/components/QrCode";
import { requireDelegatePage } from "@/lib/auth";
import { getDelegate } from "@/lib/delegates";
import { buildPortalStatus } from "@/lib/portal";
import { formatDateTime, formatTime12, formatTimeOfDay } from "@/lib/time";
import { CONFERENCE_DAYS, MEAL_LABELS, STAFF_ACCESS_LABELS } from "@/lib/constants";
import { committeeNotice } from "@/lib/committee";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Home" };

export default async function PortalHomePage() {
  const session = await requireDelegatePage();
  const delegate = getDelegate(session.delegateId);
  if (!delegate) notFound();
  const status = buildPortalStatus(delegate);
  // Only committee people have a committee notice board.
  const notice =
    delegate.person_type === "DELEGATE" || delegate.person_type === "EB"
      ? committeeNotice(delegate.committee)
      : null;
  const dayInfo = status.dayInfo;
  const events = status.events;

  const packageLabel =
    delegate.package_type === "RESIDENTIAL"
      ? `Residential${delegate.room_number ? ` · Room ${delegate.room_number}` : ""}`
      : "Non-Residential";
  const dietaryLabel =
    delegate.dietary === "NON_VEG"
      ? "Non-Veg"
      : delegate.dietary === "VEG"
        ? "Veg"
        : "Other / Special";

  return (
    <div className="space-y-4">
      <AutoRefresh seconds={30} />

      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="pill bg-surface text-muted ring-1 ring-line">
              <CalendarDays className="h-3 w-3" />
              Day {status.activeDay} · {dayInfo.label}
            </span>
            {status.checkedInToday ? (
              <span className="pill bg-emerald-brand/10 text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Checked in today
              </span>
            ) : (
              <span className="pill bg-cream text-amber-300">
                Not checked in yet
              </span>
            )}
          </div>
          <h1 className="mt-2.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[40px]">
            Welcome back, {delegate.full_name.split(" ")[0]}.
          </h1>
          <p className="mt-1 text-[13.5px] text-muted">
            {[delegate.committee, delegate.portfolio].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Link href="/portal/meals" className="btn-primary btn-sm self-start sm:self-auto">
          <UtensilsCrossed className="h-3.5 w-3.5" />
          Meal vouchers
        </Link>
      </header>

      {delegate.staff_access && (
        <section className="rounded-3xl border border-cyan-brand/40 bg-cyan-pale/60 p-5">
          <p className="eyebrow">Your staff station</p>
          <h2 className="mt-1 text-[18px] font-bold text-primary">
            {STAFF_ACCESS_LABELS[delegate.staff_access]}
          </h2>
          <p className="mt-1 text-[12.5px] leading-5 text-muted">
            Sign in with the staff username and password from your welcome email. It is separate from
            your portal PIN.
          </p>
          <a href="/login" className="btn-primary btn-sm mt-3 inline-flex">
            Open staff sign-in <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </section>
      )}

      {notice && (
        <section className="rounded-3xl border border-amber-400/30 bg-amber-400/[0.08] p-5">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
            <Megaphone className="h-3.5 w-3.5" /> From your Executive Board
          </p>
          <p className="mt-2 whitespace-pre-line break-words text-[13.5px] leading-6 text-primary">
            {notice.notice}
          </p>
          <p className="mt-2 text-[10.5px] text-subtle">
            {notice.notice_by} · {formatDateTime(notice.notice_at)}
          </p>
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.06fr_0.94fr]">
        <div className="space-y-4">
          {/* Gate pass */}
          <section className="overflow-hidden rounded-3xl border border-white/10 bg-[#0A1222]/80 text-white shadow-card backdrop-blur-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-brand">
                  Official gate pass
                </p>
                <p className="mt-1 text-[17px] font-bold tracking-tight">
                  Valid all three days
                </p>
              </div>
              <ShieldCheck className="h-6 w-6 text-cyan-brand" />
            </div>
            <div className="grid gap-5 p-5 sm:grid-cols-[auto_1fr] sm:items-center">
              <div className="mx-auto rounded-2xl bg-white p-3 shadow-sm sm:mx-0">
                <QrCode value={delegate.gate_qr_token} size={184} />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[13px] font-bold tracking-[0.12em] text-cyan-brand">
                  {delegate.delegate_code}
                </p>
                <h2 className="mt-1.5 text-[22px] font-bold leading-tight tracking-tight">
                  {delegate.full_name}
                </h2>
                <p className="mt-1 text-[12.5px] text-white/55">
                  {delegate.school || "Kathmandu World School"}
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/80">
                    {packageLabel}
                  </span>
                  <span className="rounded-full bg-emerald-brand px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-white">
                    {dietaryLabel}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <a
                    href={`/api/passes/${delegate.delegate_code}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-white/75 transition hover:border-cyan-brand/50 hover:text-white"
                  >
                    <Download className="h-3 w-3" />
                    Open PNG pass
                  </a>
                  {status.checkedInAt && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-brand/15 px-3 py-1.5 text-[10.5px] font-semibold text-emerald-200">
                      <CheckCircle2 className="h-3 w-3" />
                      In since {formatTimeOfDay(status.checkedInAt)}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="border-t border-white/10 px-5 py-3 text-[10.5px] text-white/35">
              One pass works for all three days. Show the live portal or your PNG
              at the gate.
            </div>
          </section>

          {/* Today's agenda */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="eyebrow">Day {status.activeDay}</p>
                <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                  Today&apos;s agenda
                </h2>
              </div>
              <Link
                href="/portal/schedule"
                className="text-[12px] font-semibold text-cyan-brand hover:underline"
              >
                All days
              </Link>
            </div>
            <div className="border-t border-line">
              {events.map((event) => (
                <div
                  key={event.id}
                  className={`flex gap-3 border-b border-line/70 px-5 py-3 last:border-b-0 ${
                    event.live ? "bg-cyan-pale/40" : ""
                  }`}
                >
                  <div className="w-[62px] shrink-0">
                    <p className="text-[11.5px] font-bold text-primary">
                      {formatTime12(event.start_time)}
                    </p>
                    <p className="text-[10px] text-subtle">
                      {formatTime12(event.end_time)}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[13px] font-semibold text-primary">
                        {event.title}
                      </p>
                      {event.live && (
                        <span className="pill shrink-0 bg-cyan-brand/25 text-cyan-brand">
                          Live
                        </span>
                      )}
                    </div>
                    {event.location && (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-subtle">
                        <MapPin className="h-3 w-3" />
                        {event.location}
                      </p>
                    )}
                  </div>
                </div>
              ))}
              {events.length === 0 && (
                <p className="px-5 py-10 text-center text-[12.5px] text-subtle">
                  The agenda for this day is being finalised.
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-4">
          {/* Certificate */}
          <section
            className={`card p-5 ${
              status.certificateEligible ? "border-emerald-brand/40" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Participation certificate</p>
                <h2 className="mt-1 text-[18px] font-bold tracking-tight text-primary">
                  {status.certificateEligible
                    ? "Eligible for certificate ✓"
                    : "Attendance progress"}
                </h2>
              </div>
              {status.certificateEligible ? (
                <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-brand/10 text-emerald-400">
                  <Sparkles className="h-5 w-5" />
                </span>
              ) : (
                <span className="grid h-10 w-10 place-items-center rounded-full bg-mist text-subtle">
                  <CalendarDays className="h-5 w-5" />
                </span>
              )}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {CONFERENCE_DAYS.map((day) => {
                const present = status.daysPresent.includes(day.day);
                return (
                  <div
                    key={day.day}
                    className={`rounded-xl border px-2.5 py-3 text-center ${
                      present
                        ? "border-emerald-brand/30 bg-emerald-brand/10"
                        : "border-line bg-mist/40"
                    }`}
                  >
                    {present ? (
                      <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-400" />
                    ) : (
                      <Circle className="mx-auto h-4 w-4 text-faint" />
                    )}
                    <p className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                      Day {day.day}
                    </p>
                    <p className="text-[9.5px] text-subtle">{day.label}</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11.5px] leading-5 text-muted">
              {status.certificateEligible
                ? "You have been marked present on all three conference days. Collect your certificate at the closing ceremony."
                : "Get your gate pass scanned at the main gate on each conference day to qualify."}
            </p>
          </section>

          {/* Credentials */}
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Portal credentials</p>
                <h2 className="mt-1 text-[18px] font-bold tracking-tight text-primary">
                  Keep these private
                </h2>
              </div>
              <KeyRound className="h-5 w-5 text-faint" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-line bg-mist/40 px-3 py-2.5">
                <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-subtle">
                  {delegate.person_type === "DELEGATE" ? "Delegate ID" : "ID"}
                </p>
                <p className="mt-1 font-mono text-[13px] font-bold text-primary">
                  {delegate.delegate_code}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-mist/40 px-3 py-2.5">
                <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-subtle">
                  PIN
                </p>
                <p className="mt-1 text-[12px] font-semibold text-muted">
                  In your welcome email
                </p>
              </div>
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-5 text-subtle">
              <IdCard className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Lost your PIN? Ask the Secretariat desk to issue a new one.
            </p>
          </section>

          {/* Hostel */}
          {delegate.package_type === "RESIDENTIAL" && (
            <section className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">Hostel pass</p>
                  <h2 className="mt-1 text-[18px] font-bold tracking-tight text-primary">
                    {delegate.hostel_wing || "Residential"}
                    {delegate.room_number ? ` · ${delegate.room_number}` : ""}
                  </h2>
                </div>
                <span
                  className={`pill ${
                    delegate.hostel_status === "IN"
                      ? "bg-emerald-brand/10 text-emerald-300"
                      : "bg-mist text-muted"
                  }`}
                >
                  <BedDouble className="h-3 w-3" />
                  {delegate.hostel_status === "IN" ? "Inside" : "Outside"}
                </span>
              </div>
              <p className="mt-2 text-[11.5px] leading-5 text-muted">
                {delegate.last_hostel_action_at
                  ? `Last scan: ${formatDateTime(delegate.last_hostel_action_at)}`
                  : "Show this QR at the hostel desk for entry and exit."}
              </p>
              {delegate.guardian_contact && (
                <p className="mt-1 text-[11px] text-subtle">
                  Guardian: {delegate.guardian_contact}
                </p>
              )}
              <Link href="/portal/hostel" className="btn-secondary btn-sm mt-3 w-full">
                Open hostel pass
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </section>
          )}

          {/* Next meal / alert */}
          <section className="card p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cream text-amber-300">
                <Clock3 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-primary">
                  {status.nextUnredeemed
                    ? status.nextUnredeemed.status === "AVAILABLE"
                      ? `${MEAL_LABELS[status.nextUnredeemed.mealType]} is ready to scan`
                      : `${MEAL_LABELS[status.nextUnredeemed.mealType]} unlocks at ${status.nextUnredeemed.unlockLabel}`
                    : "All meals for today are complete"}
                </p>
                <p className="mt-1 text-[11.5px] leading-5 text-muted">
                  Meal vouchers only unlock 30 minutes before the meal and cannot
                  be reused. Keep the portal open at the dining hall.
                </p>
                <Link
                  href="/portal/meals"
                  className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-cyan-brand"
                >
                  Open meal pass <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </section>

          {status.checkedInToday === false && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-400/[0.08] px-4 py-3.5">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <p className="text-[11.5px] leading-5 text-amber-300">
                Your gate pass has not been scanned today. Stop at the main gate
                before sessions begin.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
