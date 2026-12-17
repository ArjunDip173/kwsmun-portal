"use client";

import { useState } from "react";
import { AlertTriangle, Check, Loader2, Megaphone, X } from "lucide-react";
import { AutoSaveBadge } from "@/components/ui/AutoSaveBadge";
import { useAutoSave } from "@/lib/useAutoSave";

export function AnnouncementControl({
  initialActive,
  initialMessage,
}: {
  initialActive: boolean;
  initialMessage: string;
}) {
  const [active, setActive] = useState(initialActive);
  const [message, setMessage] = useState(initialMessage);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoSave = useAutoSave();

  function scheduleSave(nextActive: boolean, nextMessage: string, delay = 400) {
    if (nextActive && !nextMessage.trim()) {
      autoSave.cancel();
      return;
    }
    autoSave.schedule(async () => {
      const response = await fetch("/api/admin/announcement", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive, message: nextMessage }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        const msg = data.error || "Could not save the notice.";
        setError(msg);
        return msg;
      }
      setError(null);
      return null;
    }, delay);
  }

  async function save(nextActive = active) {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch("/api/admin/announcement", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive, message }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not save the notice.");
        return;
      }
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div>
          <p className="eyebrow">Emergency banner</p>
          <h2 className="mt-1 text-[18px] font-bold tracking-tight text-primary">
            Alert every screen
          </h2>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={active}
          onClick={() => {
            const next = !active;
            setActive(next);
            scheduleSave(next, message, 0);
          }}
          className={`relative mt-1 h-[28px] w-[48px] shrink-0 rounded-full transition ${
            active ? "bg-alert" : "bg-raised"
          }`}
        >
          <span
            className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-surface shadow transition-all ${
              active ? "left-[23px]" : "left-[3px]"
            }`}
          />
        </button>
      </div>
      <div className="space-y-3 p-5">
        <textarea
          className="textarea min-h-[80px] resize-y"
          value={message}
          maxLength={500}
          onChange={(event) => {
            const next = event.target.value;
            setMessage(next);
            // A live banner is on every screen: never publish half a sentence.
            if (active) autoSave.cancel();
            else scheduleSave(false, next, 400);
          }}
          placeholder="e.g. Day 2 committee sessions begin at 9:30 AM. Please carry your gate pass."
        />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <p className="text-[10.5px] text-subtle">{message.length}/500</p>
            <AutoSaveBadge
              status={autoSave.status}
              idleLabel={active ? "Press Publish to update the banner" : "Draft auto-saves"}
            />
          </div>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || (active && !message.trim())}
            className="btn-primary btn-sm"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : saved ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Megaphone className="h-3.5 w-3.5" />
            )}
            {saving ? "Saving…" : saved ? "Saved" : active ? "Publish" : "Save notice"}
          </button>
        </div>
        {error && (
          <p className="flex items-start gap-1.5 text-[11.5px] text-alert">
            <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </p>
        )}
        {active && message.trim() && (
          <div className="rounded-xl bg-alert px-3.5 py-2.5 text-[11.5px] font-semibold leading-5 text-white">
            <span className="mr-1 uppercase tracking-[0.06em]">Urgent notice:</span>
            {message}
          </div>
        )}
        {active && !message.trim() && (
          <p className="flex items-start gap-1.5 rounded-xl bg-amber-400/[0.08] px-3 py-2.5 text-[11px] text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Write a message before turning the banner on.
          </p>
        )}
        <p className="text-[10.5px] leading-4 text-subtle">
          Appears at the top of every public and delegate page. Updates poll every
          10 seconds, so a change lands without a refresh.
        </p>
      </div>
    </section>
  );
}
