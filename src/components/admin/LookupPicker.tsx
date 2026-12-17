"use client";

import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import type { Delegate } from "@/lib/types";
import { RoleTag } from "@/components/ui/RoleTag";

export function LookupPicker({
  onSelect,
  placeholder = "Search name, delegate ID, school…",
  residentialOnly = false,
  autoFocus = false,
}: {
  onSelect: (delegate: Delegate) => void;
  placeholder?: string;
  residentialOnly?: boolean;
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Delegate[]>([]);
  const [loading, setLoading] = useState(false);
  // The search the shown results (or the "nothing found" note) belong to.
  const [answered, setAnswered] = useState<{ term: string; failed: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (query.trim().length < 2) {
        setResults([]);
        setAnswered(null);
        return;
      }
      setLoading(true);
      try {
        const response = await fetch(
          `/api/admin/lookup?q=${encodeURIComponent(query.trim())}`,
          { cache: "no-store" },
        );
        if (!response.ok) throw new Error(String(response.status));
        const payload = (await response.json()) as { delegates: Delegate[] };
        if (!cancelled) {
          setResults(payload.delegates);
          setAnswered({ term: query.trim(), failed: false });
        }
      } catch {
        if (!cancelled) {
          setResults([]);
          setAnswered({ term: query.trim(), failed: true });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const visible = residentialOnly
    ? results.filter((row) => row.package_type === "RESIDENTIAL")
    : results;

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <input
          className="input pl-10"
          autoFocus={autoFocus}
          aria-label={placeholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
        />
        {loading && (
          <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-faint" />
        )}
      </div>
      {!loading && visible.length === 0 && answered?.term === query.trim() && (
        <p className={`px-1 text-[12px] ${answered.failed ? "text-alert" : "text-subtle"}`}>
          {answered.failed
            ? "Search failed. Check the connection and try again."
            : residentialOnly
              ? "Nobody residential matches."
              : "No delegate matches."}
        </p>
      )}
      {visible.length > 0 && (
        <div className="max-h-64 divide-y divide-line overflow-y-auto rounded-2xl border border-line bg-surface">
          {visible.map((delegate) => (
            <button
              key={delegate.id}
              type="button"
              onClick={() => {
                onSelect(delegate);
                setQuery("");
                setResults([]);
              }}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-mist/60"
            >
              <span className="min-w-0">
                <span className="block truncate text-[12.5px] font-semibold text-primary">
                  {delegate.full_name}
                  <RoleTag person={delegate} />
                </span>
                <span className="block truncate text-[10.5px] text-subtle">
                  {delegate.delegate_code} · {delegate.committee}
                </span>
              </span>
              <span className="pill shrink-0 bg-mist text-muted">
                {delegate.package_type === "RESIDENTIAL" ? "Res" : "Non-res"}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
