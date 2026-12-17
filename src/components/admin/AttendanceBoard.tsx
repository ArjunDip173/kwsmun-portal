"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Loader2,
  Users,
} from "lucide-react";
import type { AttendanceWithDelegate } from "@/lib/types";
import type { RollCallSummary } from "@/lib/committee";
import type { QuorumRow } from "@/lib/reports";
import { CONFERENCE_DAYS } from "@/lib/constants";
import { formatTimeOfDay } from "@/lib/time";
import { RoleTag } from "@/components/ui/RoleTag";

type Payload = {
  day: number;
  activeDay: number;
  attendance: AttendanceWithDelegate[];
  quorum: QuorumRow[];
  rollCalls: RollCallSummary[];
  counts: { total: number; residential: number; nonResidential: number };
};

export function AttendanceBoard({ initial }: { initial: Payload }) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (day: number) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/attendance?day=${day}`, {
        cache: "no-store",
      });
      if (response.ok) setData((await response.json()) as Payload);
    } catch {
      /* keep last data */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (data.day !== data.activeDay) void load(data.day);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Totals and quorum are about delegates; the list below shows everyone.
  const delegatesPresent = data.attendance.filter((row) => row.person_type === "DELEGATE").length;
  const presentPercent =
    data.counts.total > 0 ? Math.round((delegatesPresent / data.counts.total) * 100) : 0;

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow">Gate & quorum</p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Attendance
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Quorum uses a simple majority (⌊N/2⌋+1) and a two-thirds threshold
            (⌈2N/3⌉).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href="/api/admin/export?type=attendance" className="btn-secondary btn-sm">
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
          <a href="/admin/scanner/gate" className="btn-primary btn-sm">
            <ClipboardCheck className="h-3.5 w-3.5" />
            Open gate scanner
          </a>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex w-full rounded-full border border-line bg-surface p-1 shadow-sm sm:w-auto">
          {CONFERENCE_DAYS.map((item) => (
            <button
              key={item.day}
              type="button"
              onClick={() => void load(item.day)}
              className={`flex-1 whitespace-nowrap rounded-full px-4 py-2 text-[12.5px] font-semibold transition sm:flex-none ${
                data.day === item.day
                  ? "bg-frost text-[#0A0B0E] shadow-sm"
                  : "text-muted hover:bg-mist hover:text-primary"
              }`}
            >
              Day {item.day}
              {data.activeDay === item.day && (
                <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-cyan-brand align-middle" />
              )}
            </button>
          ))}
        </div>
        {loading && (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-subtle">
            <Loader2 className="h-3 w-3 animate-spin" /> loading
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { label: "Total delegates", value: data.counts.total, tone: "bg-mist text-cyan-brand" },
          {
            label: "Delegates present",
            value: delegatesPresent,
            tone: "bg-emerald-brand/10 text-emerald-400",
          },
          {
            label: "Absent",
            value: Math.max(0, data.counts.total - delegatesPresent),
            tone: "bg-cream text-amber-300",
          },
          {
            label: "Attendance",
            value: `${presentPercent}%`,
            tone: "bg-cyan-pale text-cyan-brand",
          },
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
                <Users className="h-4 w-4" />
              </span>
            </div>
          </div>
        ))}
      </div>

      {data.rollCalls.length > 0 && (
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow">Day {data.day} roll calls</p>
              <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                Taken by the Executive Boards
              </h2>
            </div>
            <a href="/api/admin/export?type=rollcall" className="btn-secondary btn-sm">
              <Download className="h-3.5 w-3.5" />
              Export roll calls
            </a>
          </div>
          <div className="divide-y divide-line">
            {data.rollCalls.map((row) => (
              <div key={`${row.committee}-${row.session_no}`} className="px-5 py-3">
                <p className="text-[13px] font-semibold text-primary">
                  {row.committee} · Session {row.session_no}
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {row.present} present · {row.voting} present &amp; voting · {row.absent} absent
                </p>
                <p className="text-[10.5px] text-subtle">
                  {row.marked_by} · {formatTimeOfDay(row.updated_at)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1fr]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow">Day {data.day} quorum</p>
              <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                Committee presence
              </h2>
            </div>
            <span className="pill bg-mist text-muted">
              {data.quorum.length} committees
            </span>
          </div>
          <div className="divide-y divide-line">
            {data.quorum.map((row) => (
              <div key={row.committee} className="px-5 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate text-[12.5px] font-semibold text-primary">
                    {row.committee}
                  </p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {row.meetsTwoThirds && (
                      <span className="pill bg-emerald-brand/10 text-emerald-300">2/3</span>
                    )}
                    {!row.meetsTwoThirds && row.meetsSimple && (
                      <span className="pill bg-cyan-pale text-cyan-brand">Simple</span>
                    )}
                    {!row.meetsSimple && (
                      <span className="pill bg-cream text-amber-300">No quorum</span>
                    )}
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-mist">
                    <div
                      className={`h-full rounded-full ${
                        row.meetsSimple ? "bg-emerald-brand" : "bg-cyan-brand"
                      }`}
                      style={{ width: `${row.percentage}%` }}
                    />
                  </div>
                  <p className="w-[82px] text-right text-[11px] text-muted">
                    <span className="font-bold text-primary">{row.present}</span>/{row.total}
                  </p>
                </div>
                <p className="mt-1 text-[10px] text-subtle">
                  Simple {row.simpleMajority} · Two-thirds {row.twoThirds}
                </p>
              </div>
            ))}
            {data.quorum.length === 0 && (
              <p className="px-5 py-10 text-center text-[12px] text-subtle">
                No committees configured.
              </p>
            )}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow">Checked in</p>
              <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                Recent gate scans
              </h2>
            </div>
          </div>
          <div className="max-h-[520px] divide-y divide-line overflow-y-auto">
            {data.attendance.map((row) => (
              <div key={row.id} className="flex items-center gap-3 px-5 py-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-brand/10 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-primary">
                    {row.full_name}
                    <RoleTag person={row} />
                  </p>
                  <p className="truncate text-[10.5px] text-subtle">
                    {row.delegate_code} · {row.committee}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11px] font-medium text-muted">
                    {formatTimeOfDay(row.checked_in_at)}
                  </p>
                  <p className="text-[9.5px] uppercase tracking-[0.08em] text-faint">
                    {row.method === "MANUAL" ? "Manual" : "QR"}
                  </p>
                </div>
              </div>
            ))}
            {data.attendance.length === 0 && (
              <p className="px-5 py-14 text-center text-[12px] text-subtle">
                Nobody has checked in for Day {data.day} yet.
              </p>
            )}
          </div>
          <div className="border-t border-line px-5 py-3">
            <a
              href="/admin/scanner/gate"
              className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-cyan-brand"
            >
              Scan more delegates <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
