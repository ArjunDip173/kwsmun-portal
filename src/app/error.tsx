"use client";

import { useEffect } from "react";

export default function ErrorScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <p className="eyebrow">Something went wrong</p>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em] text-primary">
          This screen could not load
        </h1>
        <p className="mt-2 text-[13px] text-muted">
          Check the campus Wi-Fi and try again. If it keeps happening, tell the secretariat desk.
        </p>
        <button type="button" onClick={reset} className="btn-primary mt-6">
          Try again
        </button>
      </div>
    </main>
  );
}
