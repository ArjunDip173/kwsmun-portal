"use client";

import { useEffect } from "react";

/** Registers the offline service worker for the delegate portal only. */
export function OfflineSupport() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/portal" })
        .then(async (registration) => {
          // Save every portal tab now, so they all open later without Wi-Fi.
          await new Promise<void>((resolve) => {
            const worker = registration.active ?? registration.waiting ?? registration.installing;
            if (!worker || worker.state === "activated") return resolve();
            worker.addEventListener("statechange", () => worker.state === "activated" && resolve());
          });
          registration.active?.postMessage("precache");
        })
        .catch(() => {
          /* unsupported (for example plain HTTP on some browsers): the portal still works online */
        });
    }
  }, []);
  return null;
}
