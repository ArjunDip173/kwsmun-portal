"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  IdCard,
  Loader2,
  LockKeyhole,
} from "lucide-react";
import { safeNext } from "@/lib/safe-next";

export function PortalLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, pin }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not sign in.");
        setLoading(false);
        return;
      }
      router.replace(safeNext(searchParams.get("next"), "/portal") || "/portal");
      router.refresh();
    } catch {
      setError("The server could not be reached. Check the campus Wi-Fi.");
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
      <div>
        <label htmlFor="code" className="label">
          KWSMUN ID
        </label>
        <div className="relative">
          <IdCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <input
            id="code"
            className="input pl-10 font-mono uppercase tracking-wide"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="KWSM7-001"
            autoCapitalize="characters"
            autoComplete="username"
            required
          />
        </div>
      </div>
      <div>
        <label htmlFor="pin" className="label">
          6-character PIN
        </label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <input
            id="pin"
            className="input pl-10 font-mono uppercase tracking-[0.2em]"
            value={pin}
            onChange={(event) => setPin(event.target.value.toUpperCase())}
            placeholder="Your 6-character PIN"
            maxLength={8}
            autoCapitalize="characters"
            autoComplete="current-password"
            required
          />
        </div>
        <p className="mt-1.5 text-[11px] leading-4 text-subtle">
          This is in your welcome email from mun@kws.edu.np, not your school
          password.
        </p>
      </div>
      <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ArrowRight className="h-4 w-4" />
        )}
        {loading ? "Opening portal…" : "Open my portal"}
      </button>
      <p className="text-center text-[12px] text-muted">
        Running a scanner or the console?{" "}
        <Link href="/login" className="font-semibold text-cyan-brand hover:underline">
          Staff sign in
        </Link>
      </p>
    </form>
  );
}
