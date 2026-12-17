"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";

type Props =
  | { kind: "GATE"; delegateId: number; dayNumber: number }
  | { kind: "MEAL"; delegateId: number; dayNumber: number; mealType: string }
  | { kind: "HOSTEL"; delegateId: number };

/** Reverses the scan just shown (allowed for 15 minutes). */
export function UndoScanButton(props: Props) {
  const [state, setState] = useState<{ tone: "idle" | "done" | "error"; text: string }>({
    tone: "idle",
    text: "",
  });
  const [busy, setBusy] = useState(false);

  async function undo() {
    if (!window.confirm("Undo this scan?")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/scans/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(props),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      setState(
        response.ok
          ? { tone: "done", text: data.message || "Undone." }
          : { tone: "error", text: data.error || "Could not undo." },
      );
    } catch {
      setState({ tone: "error", text: "Could not reach the server." });
    } finally {
      setBusy(false);
    }
  }

  if (state.tone === "done") {
    return <p className="rounded-xl bg-amber-400/10 px-3 py-2 text-[12px] font-semibold text-amber-300">{state.text}</p>;
  }
  return (
    <div>
      <button type="button" onClick={undo} disabled={busy} className="btn-secondary btn-sm w-full">
        <Undo2 className="h-3.5 w-3.5" /> Undo this scan
      </button>
      {state.tone === "error" && <p className="mt-1.5 text-[11.5px] text-alert">{state.text}</p>}
    </div>
  );
}
