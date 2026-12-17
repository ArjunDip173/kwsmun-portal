"use client";
import { UndoScanButton } from "./UndoScanButton";

import { useState } from "react";
import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  LogIn,
  LogOut,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  UserRound,
  X,
} from "lucide-react";
import { QrScanner, beep } from "@/components/admin/QrScanner";
import { CameraStatus, useScanStation } from "./station";
import { LookupPicker } from "@/components/admin/LookupPicker";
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
  hostel_wing: string;
  room_number: string;
  hostel_status: string;
  guardian_contact: string;
};

type Result =
  | {
      status: "OK";
      action: "ENTRY" | "EXIT";
      delegate: DelegateMini;
      timestamp: string;
    }
  | {
      status: "PASSBACK";
      action: "ENTRY";
      delegate: DelegateMini;
      since: string | null;
    }
  | { status: "INVALID_EXIT"; action: "EXIT"; delegate: DelegateMini }
  | { status: "NOT_RESIDENTIAL"; delegate: DelegateMini }
  | { status: "NOT_FOUND" };

type HistoryRow = { key: string; name: string; action: string; ok: boolean; at: string };

export function HostelScanner() {
  const [mode, setMode] = useState<"ENTRY" | "EXIT">("ENTRY");
  const [manualOpen, setManualOpen] = useState(false);
  const { scanning, cameraOff, setCameraOff, result, setResult, error, history, pause, resume, remember, send } =
    useScanStation<Result, HistoryRow>("/api/admin/scans/hostel");

  function applyResult(payload: Result) {
    setResult(payload);
    beep(payload.status === "OK" ? "ok" : "error");
    if (payload.status === "OK") {
      remember({
        key: `${payload.delegate.delegate_code}-${Date.now()}`,
        name: payload.delegate.full_name,
        action: payload.action,
        ok: true,
        at: payload.timestamp,
      });
    } else if (payload.status === "PASSBACK" || payload.status === "INVALID_EXIT") {
      remember({
        key: `${payload.delegate.delegate_code}-${Date.now()}`,
        name: payload.delegate.full_name,
        action: payload.status,
        ok: false,
        at: new Date().toISOString(),
      });
    }
    // A good scan clears itself; a problem stays until it is dismissed.
    pause(payload.status === "OK" ? 2000 : undefined);
  }

  async function scanToken(token: string) {
    const payload = await send({ token, mode });
    if (!payload) return false;
    applyResult(payload);
  }

  async function manualAction(delegateId: number) {
    setManualOpen(false);
    const payload = await send({ delegateId, mode }, "Could not update the hostel status.");
    if (payload) applyResult(payload);
  }

  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">Scanner mode</p>
        <h1 className="mt-1.5 text-[28px] font-extrabold tracking-[-0.035em] text-primary sm:text-[34px]">
          Hostel scanner
        </h1>
        <p className="mt-1 text-[12.5px] text-muted">
          Switch between entry and exit. A second entry without an exit is blocked
          as a passback.
        </p>
      </header>

      <div className="grid gap-2 sm:grid-cols-2">
        {(["ENTRY", "EXIT"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setMode(value);
              resume();
            }}
            className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-[13px] font-bold uppercase tracking-[0.08em] transition ${
              mode === value
                ? value === "ENTRY"
                  ? "border-emerald-brand bg-emerald-brand text-white shadow-card"
                  : "border-frost bg-frost text-[#0A0B0E] shadow-card"
                : "border-line bg-surface text-muted hover:bg-mist"
            }`}
          >
            {value === "ENTRY" ? (
              <LogIn className="h-4 w-4" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            {value === "ENTRY" ? "Entry mode" : "Exit mode"}
          </button>
        ))}
      </div>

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
            live={mode === "ENTRY" ? "Scanning for entry" : "Scanning for exit"}
            fallback="manual entry"
            onResume={result ? undefined : resume}
          />

          <button
            type="button"
            onClick={() => setManualOpen((value) => !value)}
            className="btn-secondary btn-sm w-full"
          >
            <UserRound className="h-3.5 w-3.5" />
            {manualOpen ? "Hide manual action" : `Manual ${mode.toLowerCase()}`}
          </button>
          {manualOpen && (
            <div className="card p-3">
              <LookupPicker
                autoFocus
                residentialOnly
                onSelect={(delegate) => void manualAction(delegate.id)}
                placeholder="Search residential people…"
              />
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
              <BedDouble className="mx-auto h-7 w-7 text-faint" />
              <p className="mt-2 text-[12.5px] font-semibold text-secondary">
                Waiting for a hostel pass
              </p>
              <p className="mt-1 text-[11px] text-subtle">
                Current mode: {mode.toLowerCase()}.
              </p>
            </div>
          )}
          {result && result.status === "OK" && (
            <div className="overflow-hidden rounded-2xl border border-emerald-brand/30 bg-surface shadow-card">
              <div className="flex items-center gap-2 bg-emerald-brand/10 px-5 py-3">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                  {result.action === "ENTRY" ? "Entry recorded" : "Exit recorded"}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="font-mono text-[11px] font-bold tracking-[0.12em] text-cyan-brand">
                  {result.delegate.delegate_code}
                </p>
                <h2 className="mt-1 text-[21px] font-bold leading-tight tracking-tight text-primary">
                  {result.delegate.full_name}
                  <RoleTag person={result.delegate} />
                </h2>
                <p className="mt-1 text-[11.5px] text-muted">
                  {result.delegate.hostel_wing || "Residential"} · Room{" "}
                  {result.delegate.room_number || "—"}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="pill bg-emerald-brand/10 text-emerald-300">
                    {result.action === "ENTRY" ? "Inside" : "Outside"}
                  </span>
                  <span className="pill bg-mist text-muted">
                    At {formatTimeOfDay(result.timestamp)}
                  </span>
                </div>
                {result.delegate.guardian_contact && (
                  <p className="mt-3 text-[10.5px] text-subtle">
                    Guardian: {result.delegate.guardian_contact}
                  </p>
                )}
                <button
                  type="button"
                  onClick={resume}
                  className="btn-secondary btn-sm mt-3 w-full"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Next scan
                </button>
              </div>
            </div>
          )}
          {result && result.status === "OK" && (
            <UndoScanButton key={result.timestamp} kind="HOSTEL" delegateId={result.delegate.id} />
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
                      row.action === "ENTRY" ? (
                        <LogIn className="h-3.5 w-3.5" />
                      ) : (
                        <LogOut className="h-3.5 w-3.5" />
                      )
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-primary">
                      {row.name}
                    </p>
                    <p className="truncate text-[10px] text-subtle">
                      {row.action}
                    </p>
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
        <HostelAlert result={result} onClose={resume} />
      )}
    </div>
  );
}

function HostelAlert({
  result,
  onClose,
}: {
  result: Exclude<Result, { status: "OK" }>;
  onClose: () => void;
}) {
  let title = "Hostel problem";
  let body = "This pass cannot be accepted.";
  let name: string | null = null;
  let code: string | null = null;
  let tone: "red" | "amber" = "red";

  if (result.status === "PASSBACK") {
    title = "Anti-passback triggered";
    body = `This delegate is already marked inside the hostel${
      result.since ? ` since ${formatTimeOfDay(result.since)}` : ""
    }. Use EXIT mode first if they are leaving and returning.`;
    name = result.delegate.full_name;
    code = result.delegate.delegate_code;
  } else if (result.status === "INVALID_EXIT") {
    title = "Already outside";
    body = "This delegate is already marked outside the hostel. Use ENTRY mode when they return.";
    name = result.delegate.full_name;
    code = result.delegate.delegate_code;
  } else if (result.status === "NOT_RESIDENTIAL") {
    title = "Not residential";
    body = "This delegate is on the non-residential package and has no hostel access.";
    name = result.delegate.full_name;
    code = result.delegate.delegate_code;
    tone = "amber";
  } else {
    title = "Unknown pass";
    body = "This QR code is not a KWSMUN 7.0 gate pass. Use the manual lookup if needed.";
  }

  return (
    <div
      className={`fixed inset-0 z-[95] !mt-0 flex flex-col text-white ${
        tone === "red" ? "bg-alert" : "bg-[#B45309]"
      }`}
    >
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
          className={`mt-8 inline-flex items-center gap-2 rounded-full bg-surface px-6 py-3 text-[13px] font-bold ${
            tone === "red" ? "text-alert" : "text-amber-300"
          }`}
        >
          <ScanLine className="h-4 w-4" /> Continue scanning
        </button>
      </div>
    </div>
  );
}
