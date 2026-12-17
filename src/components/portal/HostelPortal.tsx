"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  Clock3,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { QrCode } from "@/components/QrCode";
import type { PortalStatus } from "@/lib/portal";
import { formatDateTime } from "@/lib/time";

export function HostelPortal({ initial }: { initial: PortalStatus }) {
  const [status, setStatus] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const delegate = status.delegate;
  const inside = delegate.hostelStatus === "IN";

  const refresh = useCallback(async (spinner = false) => {
    if (spinner) setRefreshing(true);
    try {
      const response = await fetch("/api/portal/status", { cache: "no-store" });
      if (!response.ok) {
        if (response.status === 401) {
          window.location.replace("/portal/login?expired=1");
          return;
        }
        setError("Could not refresh hostel status.");
        return;
      }
      setStatus((await response.json()) as PortalStatus);
      setError(null);
    } catch {
      setError("Could not refresh hostel status. Check the campus Wi-Fi.");
    } finally {
      if (spinner) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 8000 + Math.random() * 3000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Residential</p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Hostel pass
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            {delegate.hostelWing || "Residential wing"}
            {delegate.roomNumber ? ` · Room ${delegate.roomNumber}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`pill ${
              inside ? "bg-emerald-brand/10 text-emerald-300" : "bg-mist text-muted"
            }`}
          >
            <BedDouble className="h-3 w-3" />
            {inside ? "Currently inside" : "Currently outside"}
          </span>
          <button
            type="button"
            onClick={() => void refresh(true)}
            disabled={refreshing}
            className="btn-secondary btn-sm"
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
        <section className="overflow-hidden rounded-3xl border border-white/10 bg-[#0A1222]/80 text-white shadow-card backdrop-blur-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-brand">
                Hostel access QR
              </p>
              <p className="mt-1 text-[16px] font-bold tracking-tight">
                Scan at the hostel desk
              </p>
            </div>
            <ShieldCheck className="h-6 w-6 text-cyan-brand" />
          </div>
          <div className="p-5 text-center">
            <div className="mx-auto inline-block rounded-2xl bg-white p-3 shadow-sm">
              <QrCode value={delegate.gateToken} size={224} />
            </div>
            <p className="mt-4 font-mono text-[12px] font-bold tracking-[0.12em] text-cyan-brand">
              {delegate.code}
            </p>
            <h2 className="mt-1 text-[21px] font-bold tracking-tight">
              {delegate.name}
            </h2>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/75">
                {delegate.hostelWing || "Residential"}
              </span>
              <span className="rounded-full bg-cyan-brand px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-navy-950">
                Room {delegate.roomNumber || "—"}
              </span>
            </div>
            <div className="mx-auto mt-5 max-w-sm rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-3 text-left">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/40">
                Guardian contact
              </p>
              <p className="mt-1 text-[12px] text-white/80">
                {delegate.guardianContact || "Not provided"}
              </p>
            </div>
          </div>
          <div className="border-t border-white/10 px-5 py-3 text-[10.5px] leading-5 text-white/35">
            The desk volunteer switches their scanner between ENTRY and EXIT. A
            second entry without an exit is blocked as a passback.
          </div>
        </section>

        <aside className="space-y-4">
          <section
            className={`card p-5 ${
              inside ? "border-emerald-brand/40" : ""
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${
                  inside
                    ? "bg-emerald-brand/10 text-emerald-400"
                    : "bg-mist text-subtle"
                }`}
              >
                {inside ? (
                  <LogIn className="h-5 w-5" />
                ) : (
                  <LogOut className="h-5 w-5" />
                )}
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-subtle">
                  Current status
                </p>
                <h2 className="mt-1 text-[20px] font-bold tracking-tight text-primary">
                  {inside ? "In the hostel" : "Outside the hostel"}
                </h2>
                <p className="mt-1 text-[11.5px] leading-5 text-muted">
                  {delegate.lastHostelActionAt
                    ? `Last action: ${formatDateTime(delegate.lastHostelActionAt)}`
                    : "No hostel scan recorded yet."}
                </p>
              </div>
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <p className="eyebrow">Recent movements</p>
              <h2 className="mt-1 text-[18px] font-bold tracking-tight text-primary">
                Hostel log
              </h2>
            </div>
            <div className="divide-y divide-line">
              {status.hostelLogs.map((log) => (
                <div key={log.id} className="flex items-center gap-3 px-5 py-3">
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                      log.action === "ENTRY"
                        ? "bg-emerald-brand/10 text-emerald-400"
                        : "bg-cream text-amber-300"
                    }`}
                  >
                    {log.action === "ENTRY" ? (
                      <LogIn className="h-3.5 w-3.5" />
                    ) : (
                      <LogOut className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-semibold text-primary">
                      {log.action === "ENTRY" ? "Entry" : "Exit"}
                    </p>
                    <p className="text-[10.5px] text-subtle">
                      {formatDateTime(log.timestamp)}
                    </p>
                  </div>
                </div>
              ))}
              {status.hostelLogs.length === 0 && (
                <p className="px-5 py-8 text-center text-[12px] text-subtle">
                  No scans yet. Your first scan will appear here.
                </p>
              )}
            </div>
          </section>

          <section className="card p-5">
            <div className="flex items-start gap-3">
              <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-subtle" />
              <p className="text-[11.5px] leading-5 text-muted">
                <span className="font-semibold text-primary">Curfew reminder.</span>{" "}
                Everyone staying in the hostel must be back inside by the
                announced curfew. The Secretariat reviews the live outside list
                after evening events.
              </p>
            </div>
          </section>

          {inside && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-brand/30 bg-emerald-brand/10 px-4 py-3.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <p className="text-[11.5px] leading-5 text-emerald-300">
                You are safely checked in. Scan again at the desk when you leave
                the hostel.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
