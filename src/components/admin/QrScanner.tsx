"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff, Loader2 } from "lucide-react";

type ScannerStatus = "idle" | "starting" | "running" | "error";

type CameraScanner = {
  stop: () => Promise<void>;
  clear: () => void;
  isScanning: boolean;
};

// Camera start and stop take a moment. Running them one after another stops a
// quick pause/resume from opening the camera twice into the same box.
let cameraQueue: Promise<unknown> = Promise.resolve();
const queued = (task: () => Promise<unknown>) => {
  cameraQueue = cameraQueue.then(task).catch(() => undefined);
  return cameraQueue;
};

/** stop() throws (rather than rejects) if the camera never started. */
async function shutDown(scanner: CameraScanner) {
  try {
    if (scanner.isScanning) await scanner.stop();
    scanner.clear();
  } catch {
    /* already stopped */
  }
}

function describeCameraError(caught: unknown) {
  const text = caught instanceof Error ? `${caught.name} ${caught.message}` : String(caught ?? "");
  if (/NotAllowed|Permission/i.test(text)) {
    return "Camera access is blocked. Allow it in the browser settings, then reload.";
  }
  if (/NotFound|no camera|Overconstrained/i.test(text)) return "No camera was found on this device.";
  if (/NotReadable|in use|Could not start video/i.test(text)) {
    return "Another app is using the camera. Close it and try again.";
  }
  return "The camera could not start. Use the manual lookup below.";
}

/**
 * Thin camera wrapper around html5-qrcode. The library is imported lazily so it
 * never runs during server rendering. Parent controls `active` to pause between
 * scans and prevent the same QR code being read twice in a row.
 */
export function QrScanner({
  active,
  onDecoded,
  onUnavailable,
  className,
}: {
  active: boolean;
  onDecoded: (text: string) => void | Promise<unknown>;
  /** Told whether the camera failed, so the page does not claim to be scanning. */
  onUnavailable?: (unavailable: boolean) => void;
  className?: string;
}) {
  const [status, setStatus] = useState<ScannerStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const decodedRef = useRef(onDecoded);
  decodedRef.current = onDecoded;
  const unavailableRef = useRef(onUnavailable);
  unavailableRef.current = onUnavailable;

  useEffect(() => {
    if (status === "error" || status === "running") {
      unavailableRef.current?.(status === "error");
    }
  }, [status]);
  const busyRef = useRef(false);
  const lastRef = useRef({ text: "", at: 0, failed: false });

  // The camera reads a code many times a second. Without this the second read
  // reaches the server while the first is in flight and a fresh check-in is
  // reported as "already checked in".
  const handleDecoded = useRef((text: string) => {
    if (busyRef.current) return;
    const last = lastRef.current;
    if (text === last.text && Date.now() - last.at < 5000) {
      // Still in front of the camera: ignore it until it has been taken away,
      // so a held-up pass is not reported again as "already scanned". A failed
      // request is the exception and is retried after the pause.
      if (!last.failed) last.at = Date.now();
      return;
    }
    busyRef.current = true;
    lastRef.current = { text, at: Date.now(), failed: false };
    let failed = false;
    void Promise.resolve(decodedRef.current(text))
      .then((result) => {
        failed = result === false;
      })
      .finally(() => {
        busyRef.current = false;
        lastRef.current = { text, at: Date.now(), failed };
      });
  });
  const rawId = useId();
  const elementId = `qr-reader-${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;

  useEffect(() => {
    if (!active) {
      setStatus("idle");
      return;
    }
    let cancelled = false;
    let scanner: CameraScanner | null = null;
    setStatus("starting");
    setError(null);

    void queued(async () => {
      if (cancelled) return;
      // Browsers only offer the camera to https:// pages (and this computer).
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setStatus("error");
        setError("The camera needs the secure https:// address of this site.");
        return;
      }
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const instance = new Html5Qrcode(elementId, { verbose: false });
        await instance.start(
          { facingMode: "environment" },
          {
            fps: 12,
            // Fit the reading square to the video on small phones.
            qrbox: (width: number, height: number) => {
              const side = Math.max(120, Math.min(250, Math.floor(Math.min(width, height) * 0.75)));
              return { width: side, height: side };
            },
          },
          (decodedText) => handleDecoded.current(decodedText),
          () => {
            /* per-frame decode misses are expected */
          },
        );
        scanner = instance as unknown as CameraScanner;
        if (cancelled) {
          await shutDown(scanner);
          scanner = null;
          return;
        }
        setStatus("running");
      } catch (caught) {
        if (cancelled) return;
        setStatus("error");
        setError(describeCameraError(caught));
      }
    });

    return () => {
      cancelled = true;
      void queued(async () => {
        if (scanner) await shutDown(scanner);
        scanner = null;
      });
    };
  }, [active, elementId]);

  return (
    <div className={`relative overflow-hidden rounded-3xl bg-navy-950 ${className ?? ""}`}>
      <div id={elementId} className="min-h-[260px] w-full [&_video]:rounded-3xl" />
      {status !== "running" && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-navy-950/80 px-6 text-center">
          {status === "error" ? (
            <div>
              <CameraOff className="mx-auto h-7 w-7 text-alert" />
              <p className="mt-2 text-[12px] font-semibold text-white">
                Camera unavailable
              </p>
              <p className="mt-1 max-w-[260px] text-[10.5px] leading-4 text-white/50">
                {error ||
                  "Allow camera access, or use the manual lookup below the scanner."}
              </p>
            </div>
          ) : status === "idle" ? (
            <div>
              <Camera className="mx-auto h-7 w-7 text-cyan-brand" />
              <p className="mt-2 text-[12px] font-semibold text-white">Camera paused</p>
            </div>
          ) : (
            <div>
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-cyan-brand" />
              <p className="mt-2 text-[12px] font-semibold text-white">
                Starting camera…
              </p>
            </div>
          )}
        </div>
      )}
      {status === "running" && (
        <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
          <Camera className="h-3 w-3 text-cyan-brand" />
          Camera live
        </div>
      )}
    </div>
  );
}

let audioContext: AudioContext | null = null;

/** Short confirmation beep. Uses one shared AudioContext to satisfy iOS. */
export function beep(kind: "ok" | "error" = "ok") {
  try {
    if (typeof window === "undefined") return;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    audioContext = audioContext ?? new Ctx();
    const context = audioContext;
    // iOS starts audio suspended until the page has been touched.
    if (context.state === "suspended") void context.resume().catch(() => undefined);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = kind === "ok" ? "sine" : "square";
    oscillator.frequency.value = kind === "ok" ? 880 : 220;
    gain.gain.setValueAtTime(0.12, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.28);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.3);
  } catch {
    /* audio is a nicety, never a blocker */
  }
}
