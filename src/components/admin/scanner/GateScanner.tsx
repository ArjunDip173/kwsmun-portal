"use client";
import { UndoScanButton } from "./UndoScanButton";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock3,
  MapPin,
  ScanLine,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { QrScanner, beep } from "@/components/admin/QrScanner";
import { CameraStatus, useScanStation } from "./station";
import { LookupPicker } from "@/components/admin/LookupPicker";
import { CONFERENCE_DAYS } from "@/lib/constants";
import { formatTimeOfDay } from "@/lib/time";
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
};

type Result =
  | { status: "OK"; delegate: DelegateMini; checkedInAt: string; dayNumber: number }
  | { status: "ALREADY"; delegate: DelegateMini; checkedInAt: string; dayNumber: number }
  | { status: "NOT_FOUND" }
  | { status: "INVALID_DAY" };

type HistoryRow = {
  key: string;
  name: string;
  code: string;
  status: "OK" | "ALREADY";
  at: string;
};

export function GateScanner({ activeDay }: { activeDay: number }) {
  const [day, setDay] = useState(activeDay);
  const [manualOpen, setManualOpen] = useState(false);
  const { scanning, cameraOff, setCameraOff, result, setResult, error, history, pause, resume, remember, send } =
    useScanStation<Result, HistoryRow>("/api/admin/scans/gate");

  function handleResult(payload: Result) {
    setResult(payload);
    beep(payload.status === "OK" ? "ok" : "error");
    if (payload.status === "OK" || payload.status === "ALREADY") {
      remember({
        key: `${payload.delegate.delegate_code}-${Date.now()}`,
        name: payload.delegate.full_name,
        code: payload.delegate.delegate_code,
        status: payload.status,
        at: payload.checkedInAt,
      });
    }
    pause(payload.status === "OK" ? 2200 : payload.status === "ALREADY" ? 2600 : 2400);
  }

  async function scanToken(token: string) {
    const payload = await send({ token, dayNumber: day });
    if (!payload) return false;
    handleResult(payload);
  }

  async function manualCheckIn(delegateId: number) {
    setManualOpen(false);
    const payload = await send({ delegateId, dayNumber: day }, "Check-in failed.");
    if (payload) handleResult(payload);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Scanner mode</p>
          <h1 className="mt-1.5 text-[28px] font-extrabold tracking-[-0.035em] text-primary sm:text-[34px]">
            Gate scanner
          </h1>
          <p className="mt-1 text-[12.5px] text-muted">
            Point the camera at the QR on a gate pass. Attendance is saved
            instantly.
          </p>
        </div>
        <div className="relative self-start sm:self-auto">
          <select
            className="select w-auto min-w-[150px] py-2 pr-9 text-[12.5px]"
            value={day}
            onChange={(event) => setDay(Number(event.target.value))}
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
            live="Scanning for passes"
            fallback="manual check-in"
            onResume={resume}
          />

          <button
            type="button"
            onClick={() => setManualOpen((value) => !value)}
            className="btn-secondary btn-sm w-full"
          >
            <UserRound className="h-3.5 w-3.5" />
            {manualOpen ? "Hide manual lookup" : "Manual check-in"}
          </button>
          {manualOpen && (
            <div className="card p-3">
              <LookupPicker autoFocus onSelect={(delegate) => void manualCheckIn(delegate.id)} />
            </div>
          )}
        </div>

        <div className="space-y-3">
          <ResultPanel result={result} />
          {result && result.status === "OK" && (
            <UndoScanButton
              key={result.checkedInAt}
              kind="GATE"
              delegateId={result.delegate.id}
              dayNumber={result.dayNumber}
            />
          )}
          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-alert/20 bg-alert/[0.06] px-4 py-3 text-[12px] text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div>
                <p className="eyebrow">This device</p>
                <h2 className="mt-0.5 text-[15px] font-bold tracking-tight text-primary">
                  Recent scans
                </h2>
              </div>
              <ScanLine className="h-4 w-4 text-faint" />
            </div>
            <div className="divide-y divide-line">
              {history.map((row) => (
                <div key={row.key} className="flex items-center gap-2.5 px-4 py-2.5">
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${
                      row.status === "OK"
                        ? "bg-emerald-brand/10 text-emerald-400"
                        : "bg-alert/10 text-alert"
                    }`}
                  >
                    {row.status === "OK" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-primary">
                      {row.name}
                    </p>
                    <p className="truncate text-[10px] text-subtle">{row.code}</p>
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
    </div>
  );
}

function ResultPanel({ result }: { result: Result | null }) {
  if (!result) {
    return (
      <div className="card px-5 py-10 text-center">
        <ScanLine className="mx-auto h-7 w-7 text-faint" />
        <p className="mt-2 text-[12.5px] font-semibold text-secondary">
          Waiting for a pass
        </p>
        <p className="mt-1 text-[11px] text-subtle">
          The last scan result will appear here.
        </p>
      </div>
    );
  }

  if (result.status === "NOT_FOUND" || result.status === "INVALID_DAY") {
    return (
      <div className="rounded-2xl border border-alert/30 bg-alert px-5 py-8 text-center text-white shadow-card">
        <ShieldAlert className="mx-auto h-8 w-8" />
        <p className="mt-2 text-[18px] font-extrabold tracking-tight">
          {result.status === "NOT_FOUND" ? "Unknown pass" : "Invalid day"}
        </p>
        <p className="mt-1 text-[12px] text-white/80">
          {result.status === "NOT_FOUND"
            ? "This QR code is not a KWSMUN 7.0 gate pass."
            : "Choose Day 1, 2 or 3 and try again."}
        </p>
      </div>
    );
  }

  const delegate = result.delegate;
  const duplicate = result.status === "ALREADY";

  return (
    <div
      className={`overflow-hidden rounded-2xl border shadow-card ${
        duplicate
          ? "border-alert/30 bg-alert text-white"
          : "border-emerald-brand/30 bg-surface"
      }`}
    >
      <div
        className={`flex items-center gap-2 px-5 py-3 ${
          duplicate ? "bg-[#B91C1C]" : "bg-emerald-brand/10"
        }`}
      >
        {duplicate ? (
          <ShieldAlert className="h-4 w-4 text-white" />
        ) : (
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
        )}
        <p
          className={`text-[11px] font-bold uppercase tracking-[0.14em] ${
            duplicate ? "text-white" : "text-emerald-300"
          }`}
        >
          {duplicate ? "Duplicate scan — already checked in" : "Checked in"}
        </p>
      </div>
      <div className="px-5 py-4">
        <p
          className={`font-mono text-[11px] font-bold tracking-[0.12em] ${
            duplicate ? "text-white/70" : "text-cyan-brand"
          }`}
        >
          {delegate.delegate_code}
        </p>
        <h2
          className={`mt-1 text-[21px] font-bold leading-tight tracking-tight ${
            duplicate ? "text-white" : "text-primary"
          }`}
        >
          {delegate.full_name}
          <RoleTag person={delegate} />
        </h2>
        <p className={`mt-1 text-[11.5px] ${duplicate ? "text-white/70" : "text-muted"}`}>
          {[delegate.committee, delegate.portfolio].filter(Boolean).join(" · ")}
        </p>
        <div
          className={`mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] ${
            duplicate ? "text-white/70" : "text-subtle"
          }`}
        >
          <span className="inline-flex items-center gap-1">
            <Clock3 className="h-3 w-3" />
            {duplicate ? "First scanned" : "Scanned"} {formatTimeOfDay(result.checkedInAt)}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3" /> Day {result.dayNumber}
          </span>
        </div>
        {duplicate && (
          <p className="mt-3 rounded-xl bg-black/15 px-3 py-2 text-[11px] leading-5 text-white/85">
            This pass was already used for Day {result.dayNumber}. Do not admit a
            duplicate; call a Secretariat member if the delegate needs help.
          </p>
        )}
      </div>
    </div>
  );
}
