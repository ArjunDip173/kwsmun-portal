"use client";
import { UndoScanButton } from "./UndoScanButton";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Loader2,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  UserRound,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { QrScanner, beep } from "@/components/admin/QrScanner";
import { CameraStatus, useScanStation } from "./station";
import { LookupPicker } from "@/components/admin/LookupPicker";
import {
  CONFERENCE_DAYS,
  MEAL_LABELS,
  type MealType,
} from "@/lib/constants";
import { formatTimeOfDay } from "@/lib/time";
import type { Delegate } from "@/lib/types";
import { RoleTag } from "@/components/ui/RoleTag";
import type { PersonType } from "@/lib/constants";

type DelegateMini = {
  id: number;
  person_type: PersonType;
  full_name: string;
  delegate_code: string;
  school: string;
  committee: string;
  portfolio: string;
  dietary: string;
  allergy_medical_notes: string;
  package_type: string;
};

type Result =
  | {
      status: "OK";
      delegate: DelegateMini;
      mealType: MealType;
      dayNumber: number;
      redeemedAt: string;
      nextMealLabel: string | null;
    }
  | {
      status: "ALREADY";
      delegate: DelegateMini;
      mealType: MealType;
      dayNumber: number;
      redeemedAt: string;
    }
  | {
      status: "NOT_OPEN";
      reason: "WRONG_DAY" | "NOT_YET_OPEN" | "WINDOW_CLOSED" | "NO_SCHEDULE";
      delegate: DelegateMini;
      mealType: MealType;
      dayNumber: number;
      unlockAt?: string;
      endAt?: string;
    }
  | { status: "NOT_FOUND" };

const reasonCopy: Record<string, string> = {
  WRONG_DAY: "This voucher is for a different conference day.",
  NOT_YET_OPEN: "This voucher has not unlocked yet. It opens 30 minutes before the meal.",
  WINDOW_CLOSED: "The meal window has closed. This voucher can no longer be used.",
  NO_SCHEDULE: "No meal is scheduled for this slot. Ask the Secretariat to check the schedule.",
};

type HistoryRow = { key: string; name: string; meal: string; ok: boolean; at: string };

export function MealScanner({ activeDay }: { activeDay: number }) {
  const { scanning, cameraOff, setCameraOff, result, error, history, pause, resume, remember, send, setResult } =
    useScanStation<Result, HistoryRow>("/api/admin/scans/meal");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualDelegate, setManualDelegate] = useState<Delegate | null>(null);
  const [manualMeal, setManualMeal] = useState<MealType>("LUNCH");
  const [manualDay, setManualDay] = useState(activeDay);
  const [manualBusy, setManualBusy] = useState(false);
  function applyResult(payload: Result) {
    setResult(payload);
    beep(payload.status === "OK" ? "ok" : "error");
    if (payload.status === "OK" || payload.status === "ALREADY") {
      remember({
        key: `${payload.delegate.delegate_code}-${payload.mealType}-${Date.now()}`,
        name: payload.delegate.full_name,
        meal: MEAL_LABELS[payload.mealType],
        ok: payload.status === "OK",
        at: payload.redeemedAt,
      });
    }
    // Keep a confirmation (with dietary and allergy notes) up long enough to
    // read; a problem stays until it is dismissed.
    pause(payload.status === "OK" ? 4000 : undefined);
  }

  async function scanToken(token: string) {
    const payload = await send({ token });
    if (!payload) return false;
    applyResult(payload);
  }

  async function manualRedeem() {
    if (!manualDelegate) return;
    setManualBusy(true);
    const payload = await send(
      { delegateId: manualDelegate.id, mealType: manualMeal, dayNumber: manualDay },
      "Manual redemption failed.",
    );
    setManualBusy(false);
    if (!payload) return;
    setManualDelegate(null);
    applyResult(payload);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Scanner mode</p>
          <h1 className="mt-1.5 text-[28px] font-extrabold tracking-[-0.035em] text-primary sm:text-[34px]">
            Meal scanner
          </h1>
          <p className="mt-1 text-[12.5px] text-muted">
            Scan live vouchers. Duplicates and expired windows trigger a red
            alert.
          </p>
        </div>
        <div className="relative self-start sm:self-auto">
          <select
            className="select w-auto min-w-[150px] py-2 pr-9 text-[12.5px]"
            value={manualDay}
            onChange={(event) => setManualDay(Number(event.target.value))}
          >
            {CONFERENCE_DAYS.map((item) => (
              <option key={item.day} value={item.day}>
                Day {item.day} · {item.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle" />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-3">
          <QrScanner
              active={scanning}
              onDecoded={(text) => scanToken(text)}
              onUnavailable={setCameraOff}
            />
          <CameraStatus
            scanning={scanning}
            cameraOff={cameraOff}
            live="Scanning for vouchers"
            fallback="manual rescue"
            onResume={result ? undefined : resume}
          />

          <button
            type="button"
            onClick={() => setManualOpen((value) => !value)}
            className="btn-secondary btn-sm w-full"
          >
            <UserRound className="h-3.5 w-3.5" />
            {manualOpen ? "Hide manual rescue" : "Manual rescue"}
          </button>
          {manualOpen && (
            <div className="card space-y-3 p-3.5">
              {manualDelegate ? (
                <div className="rounded-xl border border-cyan-brand/40 bg-cyan-pale/60 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-bold text-primary">
                        {manualDelegate.full_name}
                        <RoleTag person={manualDelegate} />
                      </p>
                      <p className="text-[10.5px] text-muted">
                        {manualDelegate.delegate_code} · {manualDelegate.committee}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setManualDelegate(null)}
                      className="grid h-7 w-7 place-items-center rounded-full text-subtle hover:bg-surface"
                      aria-label="Clear"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <LookupPicker autoFocus onSelect={setManualDelegate} />
              )}
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(MEAL_LABELS) as MealType[]).map((meal) => (
                  <button
                    key={meal}
                    type="button"
                    onClick={() => setManualMeal(meal)}
                    className={`rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                      manualMeal === meal
                        ? "border-frost bg-frost text-[#0A0B0E]"
                        : "border-line bg-surface text-muted"
                    }`}
                  >
                    {MEAL_LABELS[meal]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void manualRedeem()}
                disabled={!manualDelegate || manualBusy}
                className="btn-primary btn-sm w-full"
              >
                {manualBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Redeem {MEAL_LABELS[manualMeal]} · Day {manualDay}
              </button>
            </div>
          )}
          {error && (
            <p className="flex items-start gap-1.5 rounded-xl border border-alert/20 bg-alert/[0.06] px-3.5 py-2.5 text-[11.5px] text-red-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </p>
          )}
        </div>

        <div className="space-y-3">
          {!result && (
            <div className="card px-5 py-10 text-center">
              <UtensilsCrossed className="mx-auto h-7 w-7 text-faint" />
              <p className="mt-2 text-[12.5px] font-semibold text-secondary">
                Waiting for a voucher
              </p>
              <p className="mt-1 text-[11px] text-subtle">
                Dietary and allergy details appear after a successful scan.
              </p>
            </div>
          )}
          {result && result.status === "OK" && (
            <MealConfirmation result={result} onNext={resume} />
          )}
          {result && result.status === "OK" && (
            <UndoScanButton
              key={result.redeemedAt}
              kind="MEAL"
              delegateId={result.delegate.id}
              dayNumber={result.dayNumber}
              mealType={result.mealType}
            />
          )}

          <section className="card overflow-hidden">
            <div className="border-b border-line px-4 py-3">
              <p className="eyebrow">This device</p>
              <h2 className="mt-0.5 text-[15px] font-bold tracking-tight text-primary">
                Recent scans
              </h2>
            </div>
            <div className="divide-y divide-line">
              {history.map((row) => (
                <div key={row.key} className="flex items-center gap-2.5 px-4 py-2.5">
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${
                      row.ok
                        ? "bg-emerald-brand/10 text-emerald-400"
                        : "bg-alert/10 text-alert"
                    }`}
                  >
                    {row.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-primary">
                      {row.name}
                    </p>
                    <p className="truncate text-[10px] text-subtle">{row.meal}</p>
                  </div>
                  <span className="text-[10px] text-subtle">
                    {formatTimeOfDay(row.at)}
                  </span>
                </div>
              ))}
              {history.length === 0 && (
                <p className="px-4 py-10 text-center text-[11.5px] text-subtle">
                  Scans will appear here.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      {result && result.status !== "OK" && (
        <MealAlert result={result} onClose={resume} />
      )}
    </div>
  );
}

function MealConfirmation({
  result,
  onNext,
}: {
  result: Extract<Result, { status: "OK" }>;
  onNext: () => void;
}) {
  const delegate = result.delegate;
  const special =
    delegate.allergy_medical_notes && delegate.allergy_medical_notes.toLowerCase() !== "no allergies"
      ? delegate.allergy_medical_notes
      : null;
  return (
    <div className="overflow-hidden rounded-2xl border border-emerald-brand/30 bg-surface shadow-card">
      <div className="flex items-center gap-2 bg-emerald-brand/10 px-5 py-3">
        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
          {MEAL_LABELS[result.mealType]} redeemed
        </p>
      </div>
      <div className="px-5 py-4">
        <p className="font-mono text-[11px] font-bold tracking-[0.12em] text-cyan-brand">
          {delegate.delegate_code}
        </p>
        <h2 className="mt-1 text-[21px] font-bold leading-tight tracking-tight text-primary">
          {delegate.full_name}
          <RoleTag person={delegate} />
        </h2>
        <p className="mt-1 text-[11.5px] text-muted">
          {[delegate.committee, delegate.portfolio].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="pill bg-emerald-brand/10 text-emerald-300">
            {delegate.dietary === "NON_VEG"
              ? "Non-Veg"
              : delegate.dietary === "VEG"
                ? "Veg"
                : "Special"}
          </span>
          <span className="pill bg-mist text-muted">
            {delegate.package_type === "RESIDENTIAL" ? "Residential" : "Non-residential"}
          </span>
          <span className="pill bg-mist text-muted">
            Day {result.dayNumber}
          </span>
        </div>
        {special && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/[0.08] px-3.5 py-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div>
              <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-amber-300">
                Dietary / medical note
              </p>
              <p className="mt-0.5 text-[11.5px] leading-5 text-amber-300">
                {special}
              </p>
            </div>
          </div>
        )}
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1 text-[10.5px] text-subtle">
            <Clock3 className="h-3 w-3" /> {formatTimeOfDay(result.redeemedAt)}
          </p>
          <button type="button" onClick={onNext} className="btn-secondary btn-sm">
            <RotateCcw className="h-3.5 w-3.5" /> Next
          </button>
        </div>
      </div>
    </div>
  );
}

function MealAlert({
  result,
  onClose,
}: {
  result: Exclude<Result, { status: "OK" }>;
  onClose: () => void;
}) {
  let title = "Voucher problem";
  let body = "This voucher cannot be accepted.";
  let code: string | null = null;
  let name: string | null = null;

  if (result.status === "ALREADY") {
    title = "This voucher was already used";
    body = `${MEAL_LABELS[result.mealType]} was redeemed at ${formatTimeOfDay(result.redeemedAt)} on Day ${result.dayNumber}. Do not serve a duplicate.`;
    code = result.delegate.delegate_code;
    name = result.delegate.full_name;
  } else if (result.status === "NOT_OPEN") {
    title =
      result.reason === "WINDOW_CLOSED"
        ? "Meal window closed"
        : result.reason === "NOT_YET_OPEN"
          ? "Voucher not unlocked yet"
          : result.reason === "WRONG_DAY"
            ? "Wrong conference day"
            : "No meal scheduled";
    body = reasonCopy[result.reason] || body;
    if (result.unlockAt) body += ` Unlocks at ${result.unlockAt}.`;
    code = result.delegate.delegate_code;
    name = result.delegate.full_name;
  } else if (result.status === "NOT_FOUND") {
    title = "Unknown voucher";
    body = "This QR code is not a KWSMUN 7.0 meal voucher. Use the manual rescue if the delegate is eligible.";
  }

  return (
    <div className="fixed inset-0 z-[95] !mt-0 flex flex-col bg-alert text-white">
      <div className="safe-top flex items-center justify-between px-5 py-4">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em]">
          <ShieldAlert className="h-3.5 w-3.5" /> Alert
        </span>
        <button
          type="button"
          onClick={onClose}
          className="grid h-9 w-9 place-items-center rounded-full bg-white/15"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
        <ShieldAlert className="h-16 w-16" />
        <h2 className="mt-5 max-w-md text-[30px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[40px]">
          {title}
        </h2>
        <p className="mt-3 max-w-md text-[14px] leading-6 text-white/80">{body}</p>
        {name && (
          <p className="mt-5 rounded-2xl bg-white/15 px-5 py-3 text-[13px] font-semibold">
            {name} <span className="ml-1 font-mono text-white/70">{code}</span>
          </p>
        )}
        <button
          type="button"
          onClick={onClose}
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-surface px-6 py-3 text-[13px] font-bold text-alert"
        >
          <ScanLine className="h-4 w-4" /> Scan next voucher
        </button>
      </div>
    </div>
  );
}
