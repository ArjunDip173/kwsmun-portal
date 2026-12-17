"use client";

import { reveal } from "@/lib/reveal";
import { useCallback, useMemo, useState } from "react";
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  LogIn,
  LogOut,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { HostelRow } from "@/lib/reports";
import { formatDateTime } from "@/lib/time";
import { RoleTag } from "@/components/ui/RoleTag";

type LogRow = {
  id: number;
  action: "ENTRY" | "EXIT";
  timestamp: string;
  full_name: string;
  delegate_code: string;
  room_number: string;
  hostel_wing: string;
};

type Payload = {
  roster: HostelRow[];
  stats: { total: number; inside: number; outside: number };
  logs: LogRow[];
};

export function HostelConsole({ initial }: { initial: Payload }) {
  const [data, setData] = useState(initial);
  const [filter, setFilter] = useState<"ALL" | "IN" | "OUT">("ALL");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/hostel/roster", {
        cache: "no-store",
      });
      if (response.ok) setData((await response.json()) as Payload);
    } catch {
      /* keep */
    }
  }, []);

  const roster = useMemo(
    () =>
      data.roster.filter((row) => {
        if (filter === "IN" && row.hostel_status !== "IN") return false;
        if (filter === "OUT" && row.hostel_status !== "OUT") return false;
        if (query.trim()) {
          const q = query.trim().toLowerCase();
          return (
            row.full_name.toLowerCase().includes(q) ||
            row.delegate_code.toLowerCase().includes(q) ||
            row.room_number.toLowerCase().includes(q)
          );
        }
        return true;
      }),
    [data.roster, filter, query],
  );

  async function act(row: HostelRow, mode: "ENTRY" | "EXIT") {
    setBusyId(row.id);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/scans/hostel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delegateId: row.id, mode }),
      });
      const payload = (await response.json()) as {
        result?: { status: string };
        error?: string;
      };
      if (!response.ok || !payload.result) {
        setMessage({ kind: "error", text: payload.error || "Could not update." });
        return;
      }
      if (payload.result.status === "PASSBACK") {
        setMessage({
          kind: "error",
          text: `${row.full_name} is already marked inside. Use EXIT first.`,
        });
      } else if (payload.result.status === "INVALID_EXIT") {
        setMessage({
          kind: "error",
          text: `${row.full_name} is already outside. Use ENTRY first.`,
        });
      } else if (payload.result.status === "OK") {
        setMessage({
          kind: "ok",
          text: `${row.full_name} marked ${mode === "ENTRY" ? "inside" : "outside"}.`,
        });
        await refresh();
      } else {
        setMessage({ kind: "error", text: "That delegate is not residential." });
      }
    } catch {
      setMessage({ kind: "error", text: "Could not reach the server." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow">Residential operations</p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Hostel & curfew
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Anti-passback entry and exit, with a live outside headcount for curfew
            checks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void refresh()} className="btn-secondary btn-sm">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <a href="/admin/scanner/hostel" className="btn-primary btn-sm">
            <ShieldCheck className="h-3.5 w-3.5" />
            Open hostel scanner
          </a>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2.5">
        {[
          { label: "Residential", value: data.stats.total, tone: "bg-mist text-cyan-brand" },
          { label: "Inside", value: data.stats.inside, tone: "bg-emerald-brand/10 text-emerald-400" },
          { label: "Outside", value: data.stats.outside, tone: "bg-cream text-amber-300" },
        ].map((card) => (
          <div key={card.label} className="card p-4">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-subtle">
              {card.label}
            </p>
            <div className="mt-1.5 flex items-end justify-between gap-2">
              <p className="text-[26px] font-extrabold leading-none tracking-tight text-primary">
                {card.value}
              </p>
              <span className={`grid h-8 w-8 place-items-center rounded-xl ${card.tone}`}>
                <BedDouble className="h-4 w-4" />
              </span>
            </div>
          </div>
        ))}
      </div>

      {data.stats.outside > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-400/[0.08] px-4 py-3.5">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="text-[11.5px] leading-5 text-amber-300">
            <span className="font-semibold">{data.stats.outside === 1 ? "1 resident is" : `${data.stats.outside} residents are`} currently outside.</span>{" "}
            Check the outside list before curfew.
          </p>
        </div>
      )}

      {message && (
        <p
          ref={reveal}
          key={message.text}
          style={{ scrollMarginTop: 84 }}
          className={`flex items-start gap-1.5 rounded-xl px-3.5 py-2.5 text-[11.5px] leading-5 ${
            message.kind === "ok"
              ? "bg-emerald-brand/10 text-emerald-300"
              : "bg-alert/[0.06] text-red-300"
          }`}
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {message.text}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <section className="card overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex rounded-full border border-line bg-mist/50 p-1">
              {(["ALL", "IN", "OUT"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition ${
                    filter === value
                      ? "bg-surface text-primary shadow-sm"
                      : "text-muted hover:text-primary"
                  }`}
                >
                  {value === "ALL" ? "Everyone" : value === "IN" ? "Inside" : "Outside"}
                </button>
              ))}
            </div>
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle" />
              <input
                className="input py-2 pl-9 text-[12px]"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Name, ID or room…"
              />
            </div>
          </div>
          <div className="max-h-[560px] divide-y divide-line overflow-y-auto">
            {roster.map((row) => {
              const inside = row.hostel_status === "IN";
              return (
                <div key={row.id} className="flex items-center gap-3 px-4 py-3">
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                      inside ? "bg-emerald-brand/10 text-emerald-400" : "bg-cream text-amber-300"
                    }`}
                  >
                    {inside ? <LogIn className="h-4 w-4" /> : <LogOut className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-semibold text-primary">
                      {row.full_name}
                      <RoleTag person={row} />
                    </p>
                    <p className="truncate text-[10.5px] text-subtle">
                      {row.delegate_code} · {row.hostel_wing || "—"} · Room{" "}
                      {row.room_number || "—"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void act(row, "ENTRY")}
                      disabled={busyId === row.id || inside}
                      className="btn-secondary btn-sm"
                      title="Mark entry"
                    >
                      {busyId === row.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <LogIn className="h-3 w-3" />
                      )}
                      In
                    </button>
                    <button
                      type="button"
                      onClick={() => void act(row, "EXIT")}
                      disabled={busyId === row.id || !inside}
                      className="btn-secondary btn-sm"
                      title="Mark exit"
                    >
                      <LogOut className="h-3 w-3" />
                      Out
                    </button>
                  </div>
                </div>
              );
            })}
            {roster.length === 0 && (
              <p className="px-5 py-14 text-center text-[12px] text-subtle">
                Nobody residential matches this filter.
              </p>
            )}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <p className="eyebrow">Movement log</p>
            <h2 className="mt-1 text-[18px] font-bold tracking-tight text-primary">
              Latest scans
            </h2>
          </div>
          <div className="divide-y divide-line">
            {data.logs.slice(0, 12).map((log) => (
              <div key={log.id} className="flex items-center gap-3 px-4 py-2.5">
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
                  <p className="truncate text-[12px] font-semibold text-primary">
                    {log.full_name}
                  </p>
                  <p className="truncate text-[10px] text-subtle">
                    {log.action === "ENTRY" ? "Entry" : "Exit"} ·{" "}
                    {formatDateTime(log.timestamp)}
                  </p>
                </div>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-faint" />
              </div>
            ))}
            {data.logs.length === 0 && (
              <p className="px-5 py-12 text-center text-[12px] text-subtle">
                No hostel scans yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
