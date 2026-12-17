"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, KeyRound, Search } from "lucide-react";
import { PaymentBadge, PaymentControl } from "@/components/admin/PaymentControl";
import { DIETARY_LABELS, PACKAGE_LABELS } from "@/lib/constants";
import type { Delegate } from "@/lib/types";
import { RoleTag } from "@/components/ui/RoleTag";

type Row = Delegate & { days_present: number; days_list?: string | null };

export function DeskView({ activeDay }: { activeDay: number }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Row[]>([]);
  const [selected, setSelected] = useState<Row | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "warn" | "error"; text: string } | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      return;
    }
    // A slow earlier search must not overwrite the results of a later one.
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/admin/delegates?q=${encodeURIComponent(term)}`);
        if (!response.ok || stale) return;
        const data = (await response.json()) as { delegates: Row[] };
        if (!stale) setResults(data.delegates.slice(0, 8));
      } catch {
        // Offline for a moment: keep the previous results.
      }
    }, 200);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query]);

  function pick(row: Row) {
    setSelected(row);
    setMessage(null);
    setPin(null);
  }

  /** Reflect a check-in on the open card and in the search results. */
  function markPresent(id: number) {
    const mark = (row: Row): Row => {
      const days = (row.days_list ?? "").split(",").filter(Boolean);
      if (row.id !== id || days.includes(String(activeDay))) return row;
      return { ...row, days_list: [...days, String(activeDay)].join(","), days_present: row.days_present + 1 };
    };
    setSelected((current) => (current ? mark(current) : current));
    setResults((current) => current.map(mark));
  }

  async function checkIn() {
    if (!selected || busy) return;
    const id = selected.id;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/scans/gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delegateId: id, dayNumber: activeDay }),
      });
      const data = (await response.json()) as { result?: { status: string }; error?: string };
      const status = data.result?.status;
      if (!response.ok) setMessage({ tone: "error", text: data.error || "Check-in failed." });
      else if (status === "OK") {
        markPresent(id);
        setMessage({ tone: "ok", text: `Checked in for Day ${activeDay}.` });
      } else if (status === "ALREADY") {
        markPresent(id);
        setMessage({ tone: "warn", text: `Already checked in for Day ${activeDay}.` });
      } else setMessage({ tone: "error", text: "Could not check in this delegate." });
    } catch {
      setMessage({ tone: "error", text: "No connection. The check-in was not recorded." });
    } finally {
      setBusy(false);
    }
  }

  async function resetPin() {
    if (!selected) return;
    if (!window.confirm("Issue a new PIN? The current PIN will stop working.")) return;
    try {
      const response = await fetch(`/api/admin/delegates/${selected.id}/pin`, { method: "POST" });
      const data = (await response.json()) as { pin?: string; error?: string };
      if (response.ok && data.pin) setPin(data.pin);
      else setMessage({ tone: "error", text: data.error || "Could not issue a PIN." });
    } catch {
      setMessage({ tone: "error", text: "No connection. The PIN was not changed." });
    }
  }

  const notes = selected?.allergy_medical_notes?.trim();
  const presentDays = (selected?.days_list ?? "").split(",").filter(Boolean).sort();
  const presentToday = presentDays.includes(String(activeDay));
  const unpaid = selected && (selected.payment_status ?? "UNPAID") !== "PAID";

  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">Registration desk</p>
        <h2 className="text-[17px] font-bold tracking-tight text-primary">Check-in desk</h2>
        <p className="mt-1 text-[11.5px] leading-5 text-muted">
          Type a name, school or ID. Checking in records Day {activeDay} attendance.
        </p>
      </header>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <input
          ref={input}
          className="input pl-10 text-[15px]"
          placeholder="Search people…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {results.length > 0 && !selected && (
        <ul className="card divide-y divide-line">
          {results.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => pick(row)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-mist/40"
              >
                <span>
                  <span className="block text-[13.5px] font-semibold text-primary">{row.full_name}<RoleTag person={row} /></span>
                  <span className="block text-[11px] text-subtle">
                    {[row.delegate_code, row.school, row.committee].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <PaymentBadge status={row.payment_status ?? "UNPAID"} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <div className="card space-y-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[20px] font-bold tracking-tight text-primary">{selected.full_name}<RoleTag person={selected} /></h3>
              <p className="font-mono text-[12px] text-cyan-brand">{selected.delegate_code}</p>
            </div>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => {
                setSelected(null);
                setQuery("");
                setResults([]);
                input.current?.focus();
              }}
            >
              Next delegate
            </button>
          </div>

          {unpaid && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-400/[0.08] px-3 py-2 text-[12.5px] font-semibold text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Payment is not confirmed. Collect or verify before handing over materials.
            </p>
          )}
          {notes && notes.toLowerCase() !== "no allergies" && (
            <p className="flex items-start gap-2 rounded-xl bg-alert/10 px-3 py-2 text-[12.5px] font-semibold text-alert">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {notes}
            </p>
          )}

          <dl className="grid grid-cols-2 gap-3 text-[12.5px] sm:grid-cols-3">
            {[
              ["School", selected.school],
              ["Committee", selected.committee],
              ["Portfolio", selected.portfolio || "—"],
              ["Package", PACKAGE_LABELS[selected.package_type]],
              ["Dietary", DIETARY_LABELS[selected.dietary]],
              ["Room", selected.package_type === "RESIDENTIAL" ? `${selected.hostel_wing || "—"} ${selected.room_number || ""}` : "—"],
              ["Phone", selected.phone || "—"],
              ["Guardian", selected.guardian_contact || "—"],
              ["Days present", presentDays.length ? presentDays.map((day) => `Day ${day}`).join(", ") : "None yet"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-subtle">{label}</dt>
                <dd className="mt-0.5 break-words text-primary">{value}</dd>
              </div>
            ))}
          </dl>

          <PaymentControl
            key={selected.id}
            delegateId={selected.id}
            status={selected.payment_status ?? "UNPAID"}
            note={selected.payment_note ?? ""}
          />

          {message && (
            <p
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-semibold ${
                message.tone === "ok"
                  ? "bg-emerald-400/10 text-emerald-300"
                  : message.tone === "warn"
                    ? "bg-amber-400/10 text-amber-300"
                    : "bg-alert/10 text-alert"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {message.text}
            </p>
          )}
          {pin && (
            <p className="rounded-xl border border-line px-3 py-2 text-[13px]">
              New PIN: <span className="font-mono text-[16px] font-bold tracking-[0.16em] text-primary">{pin}</span>
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={checkIn} disabled={busy || presentToday}>
              <CheckCircle2 className="h-4 w-4" />{" "}
              {presentToday ? `Checked in for Day ${activeDay}` : `Check in for Day ${activeDay}`}
            </button>
            <a className="btn-secondary" href={`/api/passes/${selected.delegate_code}`} download>
              <Download className="h-4 w-4" /> Gate pass
            </a>
            <button type="button" className="btn-secondary" onClick={resetPin}>
              <KeyRound className="h-4 w-4" /> New PIN
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
