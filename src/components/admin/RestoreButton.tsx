"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RestoreButton({ id }: { id: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function restore() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/trash/${id}`, { method: "POST" });
      if (response.ok) router.refresh();
      else setError(((await response.json()) as { error?: string }).error || "Could not restore.");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="text-right">
      <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={restore}>
        Restore
      </button>
      {error && <p className="mt-1 max-w-[240px] text-[11px] text-alert">{error}</p>}
    </div>
  );
}
