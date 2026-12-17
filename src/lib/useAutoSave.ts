"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type AutoSaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Coordinates debounced or immediate auto-saves.
 * - A pending edit is never silently dropped: closing the window, switching to
 *   another record or leaving the page sends it at once.
 * - Saves run one after another, so an older request can never land last and
 *   overwrite a newer one.
 */
export function useAutoSave() {
  const router = useRouter();
  const [status, setStatus] = useState<AutoSaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);
  const pendingRef = useRef<(() => void) | null>(null);
  const chainRef = useRef<Promise<unknown>>(Promise.resolve());
  const seqRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  /** Send the waiting edit now. */
  const flush = useCallback(() => {
    clearTimer();
    const run = pendingRef.current;
    pendingRef.current = null;
    run?.();
  }, [clearTimer]);

  /** Drop the waiting edit (the form no longer holds something worth saving). */
  const cancel = useCallback(() => {
    clearTimer();
    pendingRef.current = null;
    seqRef.current += 1;
    setStatus("idle");
    setError(null);
  }, [clearTimer]);

  /** Finish with the current record: send what is waiting, clear the indicator. */
  const reset = useCallback(() => {
    flush();
    seqRef.current += 1;
    setStatus("idle");
    setError(null);
  }, [flush]);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    };
  }, [flush]);

  const schedule = useCallback(
    (fn: () => Promise<string | null>, delay = 400) => {
      clearTimer();
      const seq = ++seqRef.current;

      const execute = async () => {
        setStatus("saving");
        setError(null);
        try {
          const err = await fn();
          if (seq !== seqRef.current) return;
          if (err) {
            setStatus("error");
            setError(err);
            return;
          }
          setStatus("saved");
          router.refresh();
          if (savedTimerRef.current !== null) {
            window.clearTimeout(savedTimerRef.current);
          }
          savedTimerRef.current = window.setTimeout(() => {
            setStatus((current) => (current === "saved" ? "idle" : current));
          }, 2200);
        } catch {
          if (seq !== seqRef.current) return;
          setStatus("error");
          setError("Could not reach the server.");
        }
      };

      const run = () => {
        chainRef.current = chainRef.current.then(execute);
      };
      pendingRef.current = run;
      if (delay <= 0) {
        flush();
      } else {
        timerRef.current = window.setTimeout(flush, delay);
      }
    },
    [router, clearTimer, flush],
  );

  return { status, error, setError, schedule, reset, cancel, flush };
}
