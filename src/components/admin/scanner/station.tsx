"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

/**
 * What the gate, meal and hostel scanners share: the camera pause, the last
 * result, the "recent scans" list and the request to the server.
 */
export function useScanStation<Result, Row>(endpoint: string) {
  const [scanning, setScanning] = useState(true);
  const [cameraOff, setCameraOff] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<Row[]>([]);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  /** Stop the camera. With a delay it starts again by itself. */
  const pause = useCallback(
    (resumeAfter?: number) => {
      clearTimer();
      setScanning(false);
      if (!resumeAfter) return;
      timerRef.current = window.setTimeout(() => {
        setScanning(true);
        setResult(null);
      }, resumeAfter);
    },
    [clearTimer],
  );

  /** Clear the last result and look for the next code. */
  const resume = useCallback(() => {
    clearTimer();
    setResult(null);
    setScanning(true);
  }, [clearTimer]);

  const remember = useCallback((row: Row) => {
    setHistory((current) => [row, ...current].slice(0, 8));
  }, []);

  /** Sends one scan or manual action. Null means no answer; `error` says why. */
  const send = useCallback(
    async (body: Record<string, unknown>, failure = "Scan failed."): Promise<Result | null> => {
      setError(null);
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = (await response.json()) as { result?: Result; error?: string };
        if (!response.ok || !data.result) {
          setError(data.error || failure);
          return null;
        }
        return data.result;
      } catch {
        setError("Could not reach the server.");
        return null;
      }
    },
    [endpoint],
  );

  return {
    scanning,
    cameraOff,
    setCameraOff,
    result,
    setResult,
    error,
    history,
    pause,
    resume,
    remember,
    send,
  };
}

/** The line under the camera: what it is doing, and a way to carry on. */
export function CameraStatus({
  scanning,
  cameraOff,
  live,
  fallback,
  onResume,
}: {
  scanning: boolean;
  cameraOff: boolean;
  /** Shown while the camera is looking, e.g. "Scanning for passes". */
  live: string;
  /** The manual route to use without a camera, e.g. "manual check-in". */
  fallback: string;
  /** Omit while a full-screen alert has its own button. */
  onResume?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span
        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
          cameraOff ? "text-amber-300" : scanning ? "text-emerald-400" : "text-subtle"
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${cameraOff ? "bg-amber-400" : scanning ? "bg-emerald-brand" : "bg-raised"}`}
        />
        {cameraOff ? `Camera off. Use ${fallback}.` : scanning ? live : "Paused after a scan"}
      </span>
      {!scanning && onResume && (
        <button type="button" onClick={onResume} className="btn-secondary btn-sm">
          <RotateCcw className="h-3.5 w-3.5" /> Scan next
        </button>
      )}
    </div>
  );
}
