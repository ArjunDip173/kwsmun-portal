"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  UtensilsCrossed,
} from "lucide-react";
import { QrCode } from "@/components/QrCode";
import type { PortalStatus } from "@/lib/portal";
import { MEAL_LABELS } from "@/lib/constants";

function kathmanduParts() {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kathmandu",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(new Date());
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  const second = Number(get("second"));
  const display = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kathmandu",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());
  return {
    display,
    minutes: hour * 60 + minute,
    seconds: second,
  };
}

function timeToMinutes(time: string | null) {
  if (!time) return 0;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function countdownLabel(target: string | null, nowMinutes: number) {
  if (!target) return "";
  const diff = timeToMinutes(target) - nowMinutes;
  if (diff <= 0) return "opening now";
  if (diff < 60) return `${diff} min`;
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  return `${hours}h ${mins}m`;
}

const statusChip: Record<string, string> = {
  REDEEMED: "bg-emerald-brand/10 text-emerald-300",
  AVAILABLE: "bg-cyan-brand/25 text-cyan-brand",
  LOCKED: "bg-mist text-muted",
  CLOSED: "bg-mist text-subtle",
};

export function MealPortal({ initial }: { initial: PortalStatus }) {
  const [status, setStatus] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [clock, setClock] = useState(() => kathmanduParts());
  const [justRedeemed, setJustRedeemed] = useState<string | null>(null);
  const previousRedeemed = useRef(
    new Set(initial.meals.filter((meal) => meal.status === "REDEEMED").map((meal) => meal.id)),
  );

  const refresh = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const response = await fetch("/api/portal/status", { cache: "no-store" });
      if (response.status === 401) {
        window.location.replace("/portal/login?expired=1");
        return;
      }
      if (!response.ok) {
        setError("Could not refresh meal status. Check the campus Wi-Fi.");
        return;
      }
      const data = (await response.json()) as PortalStatus;
      const redeemedNow = data.meals.find(
        (meal) =>
          meal.status === "REDEEMED" && !previousRedeemed.current.has(meal.id),
      );
      if (redeemedNow) {
        setJustRedeemed(MEAL_LABELS[redeemedNow.mealType]);
        previousRedeemed.current.add(redeemedNow.id);
        window.setTimeout(() => setJustRedeemed(null), 6000);
      }
      setStatus(data);
      setError(null);
    } catch {
      setError("Could not refresh meal status. Check the campus Wi-Fi.");
    } finally {
      if (showSpinner) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const clockTimer = setInterval(() => setClock(kathmanduParts()), 1000);
    return () => clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    const pollTimer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
      // Spread out, so two hundred phones do not all ask in the same instant.
    }, 4000 + Math.random() * 2000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const availableMeal = status.meals.find((meal) => meal.status === "AVAILABLE");
  const latestRedeemed = [...status.meals]
    .reverse()
    .find((meal) => meal.status === "REDEEMED");
  // A meal with no event on the schedule has no unlock time; it never blocks "all done".
  const scheduledMeals = status.meals.filter((meal) => meal.status !== "LOCKED" || meal.unlockLabel);
  const nextMeal = scheduledMeals.find((meal) => meal.status === "LOCKED");
  const allDone =
    scheduledMeals.length > 0 &&
    scheduledMeals.every((meal) => meal.status === "REDEEMED" || meal.status === "CLOSED");
  const nextUnlock = nextMeal?.unlockLabel
    ? status.meals.find((meal) => meal.id === nextMeal.id)?.unlockLabel
    : null;

  const redeemedCount = status.meals.filter((meal) => meal.status === "REDEEMED").length;

  const headline = useMemo(() => {
    if (availableMeal) return `${MEAL_LABELS[availableMeal.mealType]} pass is live`;
    if (justRedeemed) return `${justRedeemed} done ✓`;
    if (allDone) return `All meals for Day ${status.activeDay} completed!`;
    if (nextMeal) return `${MEAL_LABELS[nextMeal.mealType]} unlocks soon`;
    return "Meal passes";
  }, [availableMeal, justRedeemed, allDone, nextMeal, status.activeDay]);

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">
            Day {status.activeDay} · {status.dayInfo.label}
          </p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Meal vouchers
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            {redeemedCount} of {status.meals.length} redeemed today
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-full border border-line bg-surface px-4 py-2 shadow-sm">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-subtle">
              Kathmandu time
            </p>
            <p className="mt-0.5 font-mono text-[13px] font-bold tabular-nums text-primary">
              {clock.display}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh(true)}
            disabled={refreshing}
            className="btn-secondary btn-sm"
            aria-label="Refresh meal status"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-alert/20 bg-alert/[0.06] px-4 py-3 text-[12.5px] text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.08fr_0.92fr]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow">Active voucher</p>
              <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                {headline}
              </h2>
            </div>
            <span className="pill bg-cyan-pale text-cyan-brand">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-brand opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-brand" />
              </span>
              Live
            </span>
          </div>

          <div className="p-5">
            {availableMeal ? (
              <div className="text-center">
                <div className="mx-auto inline-grid place-items-center rounded-3xl bg-white p-2">
                  <div className="qr-live">
                    <QrCode value={availableMeal.qrToken} size={236} />
                  </div>
                </div>
                <h3 className="mt-4 text-[24px] font-extrabold tracking-tight text-primary">
                  {MEAL_LABELS[availableMeal.mealType]}
                </h3>
                <p className="mt-1 text-[12.5px] text-muted">
                  {availableMeal.startLabel} – {availableMeal.endLabel} · Dining Hall
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  <span className="pill bg-emerald-brand/10 text-emerald-300">
                    {status.delegate.dietary === "NON_VEG"
                      ? "Non-Veg"
                      : status.delegate.dietary === "VEG"
                        ? "Veg"
                        : "Special"}
                  </span>
                  <span className="pill bg-mist text-muted">
                    {status.delegate.code}
                  </span>
                </div>
                <p className="mx-auto mt-4 max-w-sm rounded-xl bg-mist px-3.5 py-2.5 text-[11px] leading-5 text-muted">
                  <ShieldCheck className="mr-1 inline h-3.5 w-3.5 align-[-2px] text-cyan-brand" />
                  The animated border and live clock prove this is a live screen.
                  A screenshot will be rejected as already redeemed.
                </p>
              </div>
            ) : latestRedeemed && justRedeemed ? (
              <div className="rounded-2xl border border-emerald-brand/30 bg-emerald-brand/10 px-6 py-12 text-center">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-brand text-white shadow-sm">
                  <CheckCircle2 className="h-8 w-8" />
                </span>
                <h3 className="mt-4 text-[26px] font-extrabold tracking-tight text-emerald-300">
                  {MEAL_LABELS[latestRedeemed.mealType]} done ✓
                </h3>
                <p className="mt-2 text-[13px] text-emerald-300">
                  {nextMeal
                    ? `${MEAL_LABELS[nextMeal.mealType]} unlocks at ${nextMeal.unlockLabel}.`
                    : `All meals for Day ${status.activeDay} are complete.`}
                </p>
              </div>
            ) : allDone ? (
              <div className="rounded-2xl border border-emerald-brand/30 bg-emerald-brand/10 px-6 py-12 text-center">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-brand text-white shadow-sm">
                  <CheckCircle2 className="h-8 w-8" />
                </span>
                <h3 className="mt-4 text-[24px] font-extrabold tracking-tight text-emerald-300">
                  All meals for Day {status.activeDay} completed!
                </h3>
                <p className="mt-2 text-[13px] text-emerald-300">
                  See you at the next conference day.
                </p>
              </div>
            ) : nextMeal ? (
              <div className="rounded-2xl border border-line bg-mist/50 px-6 py-12 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-surface text-subtle shadow-sm">
                  <LockKeyhole className="h-6 w-6" />
                </span>
                <h3 className="mt-4 text-[22px] font-extrabold tracking-tight text-primary">
                  {MEAL_LABELS[nextMeal.mealType]} is locked
                </h3>
                <p className="mt-2 text-[13px] text-muted">
                  Unlocks at{" "}
                  <span className="font-semibold text-primary">
                    {nextMeal.unlockLabel}
                  </span>{" "}
                  ·{" "}
                  <span className="tabular-nums">
                    {countdownLabel(nextMeal.unlockTime, clock.minutes)} to go
                  </span>
                </p>
                <p className="mx-auto mt-3 max-w-xs text-[11.5px] leading-5 text-subtle">
                  Vouchers unlock exactly 30 minutes before the scheduled meal.
                  Come back then — this screen updates by itself.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-line bg-mist/50 px-6 py-12 text-center">
                <UtensilsCrossed className="mx-auto h-8 w-8 text-faint" />
                <p className="mt-3 text-[13px] font-semibold text-secondary">
                  No meal vouchers for today
                </p>
                <p className="mt-1 text-[11.5px] text-subtle">
                  Ask the Secretariat if this looks wrong.
                </p>
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <p className="eyebrow">Today&apos;s vouchers</p>
              <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                {status.dayInfo.weekday}, {status.dayInfo.label}
              </h2>
            </div>
            <div className="divide-y divide-line">
              {status.meals.map((meal) => (
                <div key={meal.id} className="flex items-center gap-3 px-5 py-3.5">
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                      meal.status === "REDEEMED"
                        ? "bg-emerald-brand/10 text-emerald-400"
                        : meal.status === "AVAILABLE"
                          ? "bg-cyan-brand/25 text-cyan-brand"
                          : "bg-mist text-subtle"
                    }`}
                  >
                    {meal.status === "REDEEMED" ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : meal.status === "AVAILABLE" ? (
                      <UtensilsCrossed className="h-4 w-4" />
                    ) : (
                      <Clock3 className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-primary">
                      {MEAL_LABELS[meal.mealType]}
                    </p>
                    <p className="text-[11px] text-subtle">
                      {meal.startLabel ? `${meal.startLabel} · ${meal.endLabel || "—"}` : "No time set"}
                    </p>
                  </div>
                  <span className={`pill ${statusChip[meal.status]}`}>
                    {meal.status === "REDEEMED"
                      ? "Used"
                      : meal.status === "AVAILABLE"
                        ? "Ready"
                        : meal.status === "CLOSED"
                          ? "Closed"
                          : meal.unlockLabel
                            ? `Unlocks ${meal.unlockLabel}`
                            : "Not scheduled"}
                  </span>
                </div>
              ))}
              {status.meals.length === 0 && (
                <p className="px-5 py-8 text-center text-[12px] text-subtle">
                  No vouchers issued for today.
                </p>
              )}
            </div>
          </section>

          <section className="card p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cream text-amber-300">
                <Clock3 className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12.5px] font-semibold text-primary">
                  Next unlock
                </p>
                <p className="mt-1 text-[12px] leading-5 text-muted">
                  {nextMeal
                    ? `${MEAL_LABELS[nextMeal.mealType]} at ${nextMeal.unlockLabel} (${countdownLabel(nextMeal.unlockTime, clock.minutes)} from now).`
                    : allDone
                      ? "Nothing left to unlock today."
                      : "Check the schedule for the next meal."}
                </p>
                {nextUnlock && (
                  <p className="mt-1 font-mono text-[11px] text-subtle">
                    Unlock target {nextUnlock}
                  </p>
                )}
              </div>
            </div>
          </section>

          {status.delegate.allergyNotes && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-400/[0.08] px-4 py-3.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-amber-300">
                  Medical / dietary note
                </p>
                <p className="mt-1 text-[11.5px] leading-5 text-amber-300">
                  {status.delegate.allergyNotes}
                </p>
              </div>
            </div>
          )}

          {refreshing && (
            <p className="flex items-center justify-center gap-2 text-[11px] text-subtle">
              <Loader2 className="h-3 w-3 animate-spin" /> refreshing
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
