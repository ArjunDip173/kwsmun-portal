"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Loader2,
  Search,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { MEAL_LABELS, type MealType } from "@/lib/constants";
import type { MealWithDelegate } from "@/lib/types";
import { formatTimeOfDay } from "@/lib/time";
import { CONFERENCE_DAYS } from "@/lib/constants";

type MealStat = {
  total: number;
  claimed: number;
  remaining: number;
  veg: number;
  nonVeg: number;
  other: number;
  open: boolean;
  unlock: number;
  end: number;
  event?: { id?: number; title?: string } | null;
};

type Payload = {
  day: number;
  activeDay: number;
  stats: Record<MealType, MealStat>;
  vouchers: MealWithDelegate[];
};

type LookupRow = {
  id: number;
  delegate_code: string;
  full_name: string;
  committee: string;
  package_type: string;
  dietary: string;
  hostel_status: string;
};

export function MealsConsole({ initial }: { initial: Payload }) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LookupRow[]>([]);
  const [selected, setSelected] = useState<LookupRow | null>(null);
  const [mealType, setMealType] = useState<MealType>("LUNCH");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async (day: number) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/meals/stats?day=${day}`, {
        cache: "no-store",
      });
      if (response.ok) setData((await response.json()) as Payload);
    } catch {
      /* keep last */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }
      try {
        const response = await fetch(
          `/api/admin/lookup?q=${encodeURIComponent(query.trim())}`,
          { cache: "no-store" },
        );
        if (response.ok) {
          const payload = (await response.json()) as { delegates: LookupRow[] };
          setResults(payload.delegates);
        }
      } catch {
        /* ignore */
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const redeemed = useMemo(
    () =>
      data.vouchers
        .filter((voucher) => voucher.status === "REDEEMED")
        .sort((a, b) => (b.redeemed_at || "").localeCompare(a.redeemed_at || ""))
        .slice(0, 18),
    [data.vouchers],
  );

  async function manualRedeem() {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/scans/meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          delegateId: selected.id,
          mealType,
          dayNumber: data.day,
        }),
      });
      const payload = (await response.json()) as {
        result?: { status: string; alreadyRedeemed?: boolean };
        error?: string;
      };
      if (!response.ok || !payload.result) {
        setMessage({ kind: "error", text: payload.error || "Could not redeem." });
        return;
      }
      if (payload.result.status === "ALREADY" || payload.result.alreadyRedeemed) {
        setMessage({
          kind: "error",
          text: `${selected.full_name} has already redeemed ${MEAL_LABELS[mealType].toLowerCase()} on Day ${data.day}.`,
        });
      } else if (payload.result.status === "OK") {
        setMessage({
          kind: "ok",
          text: `${MEAL_LABELS[mealType]} redeemed for ${selected.full_name}.`,
        });
        setSelected(null);
        setQuery("");
        setResults([]);
        await load(data.day);
      } else {
        setMessage({
          kind: "error",
          text: "That meal is not open for manual redemption right now.",
        });
      }
    } catch {
      setMessage({ kind: "error", text: "Could not reach the server." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow">Catering operations</p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Meal service
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Live voucher counters, dietary totals and manual rescue redemption.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href="/api/admin/export?type=meals" className="btn-secondary btn-sm">
            Export meals
          </a>
          <a href="/admin/scanner/meals" className="btn-primary btn-sm">
            <UtensilsCrossed className="h-3.5 w-3.5" />
            Open meal scanner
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

      <div className="grid gap-3 md:grid-cols-3">
        {(Object.keys(data.stats) as MealType[]).map((meal) => {
          const stat = data.stats[meal];
          const percent = stat.total > 0 ? Math.round((stat.claimed / stat.total) * 100) : 0;
          return (
            <div key={meal} className="card p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-subtle">
                    {MEAL_LABELS[meal]}
                  </p>
                  <p className="mt-1.5 text-[28px] font-extrabold leading-none tracking-tight text-primary">
                    {stat.claimed}
                    <span className="text-[14px] font-semibold text-subtle">
                      /{stat.total}
                    </span>
                  </p>
                </div>
                <span
                  className={`pill ${
                    stat.open
                      ? "bg-emerald-brand/10 text-emerald-300"
                      : "bg-mist text-subtle"
                  }`}
                >
                  {stat.open ? "Open" : stat.claimed >= stat.total && stat.total > 0 ? "Done" : "Closed"}
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-mist">
                <div
                  className="h-full rounded-full bg-cyan-brand"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
                {[
                  { label: "Veg", value: stat.veg },
                  { label: "Non-veg", value: stat.nonVeg },
                  { label: "Other", value: stat.other },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg bg-mist/60 px-1 py-1.5">
                    <p className="text-[12px] font-bold text-primary">{item.value}</p>
                    <p className="text-[9px] uppercase tracking-[0.06em] text-subtle">
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[10.5px] text-subtle">
                {stat.remaining} remaining · {stat.event ? "meal window set" : "no schedule"}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1fr]">
        <section className="card p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow">Manual rescue</p>
              <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                Redeem for a delegate
              </h2>
            </div>
            <AlertCircle className="h-5 w-5 text-faint" />
          </div>
          <p className="mt-1.5 text-[11.5px] leading-5 text-muted">
            Use when a phone is dead or the QR will not scan. This overrides the
            time window but still blocks duplicate claims.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="meals-console-1" className="label">Find delegate</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                <input id="meals-console-1"
                  className="input pl-10"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setSelected(null);
                  }}
                  placeholder="Name, delegate ID or school…"
                />
              </div>
            </div>

            {results.length > 0 && !selected && (
              <div className="max-h-52 overflow-y-auto rounded-xl border border-line">
                {results.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => {
                      setSelected(row);
                      setResults([]);
                      setQuery(row.full_name);
                    }}
                    className="flex w-full items-center justify-between gap-2 border-b border-line px-3.5 py-2.5 text-left last:border-b-0 hover:bg-mist/60"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-semibold text-primary">
                        {row.full_name}
                      </span>
                      <span className="block truncate text-[10.5px] text-subtle">
                        {row.delegate_code} · {row.committee}
                      </span>
                    </span>
                    <span className="pill shrink-0 bg-mist text-muted">
                      {row.package_type === "RESIDENTIAL" ? "Res" : "Non-res"}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {selected && (
              <div className="rounded-xl border border-cyan-brand/40 bg-cyan-pale/60 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-bold text-primary">{selected.full_name}</p>
                    <p className="text-[10.5px] text-muted">
                      {selected.delegate_code} · {selected.committee} ·{" "}
                      {selected.dietary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(null);
                      setQuery("");
                    }}
                    className="grid h-7 w-7 place-items-center rounded-full text-subtle hover:bg-surface"
                    aria-label="Clear"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="label">Meal</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(MEAL_LABELS) as MealType[]).map((meal) => (
                  <button
                    key={meal}
                    type="button"
                    onClick={() => setMealType(meal)}
                    className={`rounded-xl border px-2 py-2 text-[11.5px] font-semibold transition ${
                      mealType === meal
                        ? "border-frost bg-frost text-[#0A0B0E]"
                        : "border-line bg-surface text-muted hover:bg-mist"
                    }`}
                  >
                    {MEAL_LABELS[meal]}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void manualRedeem()}
              disabled={!selected || busy}
              className="btn-primary w-full py-2.5"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {busy ? "Redeeming…" : `Redeem ${MEAL_LABELS[mealType]}`}
            </button>

            {message && (
              <p
                className={`flex items-start gap-1.5 rounded-xl px-3 py-2.5 text-[11.5px] leading-5 ${
                  message.kind === "ok"
                    ? "bg-emerald-brand/10 text-emerald-300"
                    : "bg-alert/[0.06] text-red-300"
                }`}
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {message.text}
              </p>
            )}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow">Day {data.day}</p>
              <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
                Recent claims
              </h2>
            </div>
            <span className="pill bg-mist text-muted">
              <Clock3 className="h-3 w-3" />
              live
            </span>
          </div>
          <div className="max-h-[460px] divide-y divide-line overflow-y-auto">
            {redeemed.map((voucher) => (
              <div key={voucher.id} className="flex items-center gap-3 px-5 py-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-brand/10 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-primary">
                    {voucher.full_name}
                  </p>
                  <p className="truncate text-[10.5px] text-subtle">
                    {voucher.delegate_code} · {MEAL_LABELS[voucher.meal_type]}
                  </p>
                </div>
                <p className="shrink-0 text-[10.5px] text-subtle">
                  {formatTimeOfDay(voucher.redeemed_at)}
                </p>
              </div>
            ))}
            {redeemed.length === 0 && (
              <p className="px-5 py-14 text-center text-[12px] text-subtle">
                No meals redeemed on Day {data.day} yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
