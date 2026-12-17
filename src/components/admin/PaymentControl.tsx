"use client";

import { useState } from "react";
import { PAYMENT_LABELS, PAYMENT_STATUSES, type PaymentStatus } from "@/lib/constants";

const TONE: Record<PaymentStatus, string> = {
  PAID: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  PARTIAL: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  UNPAID: "border-alert/40 bg-alert/10 text-alert",
};

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${TONE[status]}`}>
      {PAYMENT_LABELS[status]}
    </span>
  );
}

/** Buttons that set a delegate's payment status immediately. */
export function PaymentControl({
  delegateId,
  status: initial,
  note: initialNote,
}: {
  delegateId: number;
  status: PaymentStatus;
  note: string;
}) {
  const [status, setStatus] = useState<PaymentStatus>(initial);
  const [note, setNote] = useState(initialNote);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(next: PaymentStatus, nextNote = note) {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/delegates/${delegateId}/payment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next, note: nextNote }),
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setError(data.error || "Could not save.");
      } else {
        setStatus(next);
      }
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {PAYMENT_STATUSES.map((value) => (
          <button
            key={value}
            type="button"
            disabled={saving}
            onClick={() => save(value)}
            className={`rounded-xl border px-3 py-1.5 text-[11.5px] font-semibold transition ${
              status === value ? TONE[value] : "border-line text-muted hover:bg-mist"
            }`}
          >
            {PAYMENT_LABELS[value]}
          </button>
        ))}
      </div>
      <input
        className="input"
        value={note}
        maxLength={120}
        placeholder="Note, e.g. Cash 3000, QR pending"
        onChange={(event) => setNote(event.target.value)}
        onBlur={() => note !== initialNote && save(status, note)}
      />
      {error && <p className="text-[11px] text-alert">{error}</p>}
    </div>
  );
}
