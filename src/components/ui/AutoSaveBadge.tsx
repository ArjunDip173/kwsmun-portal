"use client";

import { AlertTriangle, Check, Loader2 } from "lucide-react";
import type { AutoSaveStatus } from "@/lib/useAutoSave";

export function AutoSaveBadge({
  status,
  idleLabel = "Auto-saves instantly",
}: {
  status: AutoSaveStatus;
  idleLabel?: string;
}) {
  if (status === "saving") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-cyan-brand">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Saving…
      </span>
    );
  }
  if (status === "saved") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-300">
        <Check className="h-3.5 w-3.5" />
        Saved
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-red-300">
        <AlertTriangle className="h-3.5 w-3.5" />
        Save failed
      </span>
    );
  }
  return <span className="text-[11px] text-subtle">{idleLabel}</span>;
}
