"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, LockKeyhole } from "lucide-react";

export function ChangePasswordForm({ username }: { username: string }) {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (next !== confirm) {
      setError("The two new passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const data = (await response.json()) as { error?: string; redirect?: string };
      if (!response.ok) {
        setError(data.error || "Could not change the password.");
        setLoading(false);
        return;
      }
      router.replace(data.redirect || "/admin");
      router.refresh();
    } catch {
      setError("The server could not be reached. Check the Wi-Fi and try again.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-alert/20 bg-alert/[0.06] px-3.5 py-3 text-[12.5px] leading-5 text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      <input type="text" name="username" value={username} readOnly hidden autoComplete="username" />
      <div>
        <label htmlFor="current" className="label">Current password</label>
        <input id="current" className="input" type="password" value={current}
          onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
      </div>
      <div>
        <label htmlFor="next" className="label">New password</label>
        <input id="next" className="input" type="password" value={next} minLength={10}
          onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required />
        <p className="mt-1.5 text-[11.5px] text-muted">At least 10 characters. A few random words works well.</p>
      </div>
      <div>
        <label htmlFor="confirm" className="label">Repeat new password</label>
        <input id="confirm" className="input" type="password" value={confirm}
          onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
      </div>
      <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
        {loading ? "Saving…" : "Set new password"}
      </button>
    </form>
  );
}
