"use client";

import { useEffect, useState } from "react";
import { Megaphone } from "lucide-react";

type Announcement = {
  active: boolean;
  message: string;
};

export function EmergencyBanner({ initial }: { initial?: Announcement }) {
  const [announcement, setAnnouncement] = useState<Announcement>(
    initial ?? { active: false, message: "" },
  );

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const response = await fetch("/api/announcement", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as Announcement;
        if (!cancelled) setAnnouncement(data);
      } catch {
        /* offline: keep the last known notice */
      }
    }
    if (!initial) void poll();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, 15_000 + Math.random() * 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [initial]);

  if (!announcement.active || !announcement.message.trim()) return null;

  return (
    <div
      role="alert"
      className="animate-slide-down bg-alert px-4 py-2.5 text-white sm:px-6"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-2.5 sm:items-center">
        <span className="relative mt-0.5 flex h-2 w-2 shrink-0 sm:mt-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/80" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
        </span>
        <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="text-[12.5px] font-semibold leading-snug tracking-[0.01em] sm:text-[13px]">
          <span className="mr-1.5 font-extrabold uppercase tracking-[0.08em]">
            Urgent notice:
          </span>
          {announcement.message}
        </p>
      </div>
    </div>
  );
}
