import { CONFERENCE_DAYS, CONFERENCE_TIME_ZONE } from "./constants";

export type KathmanduNow = {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  seconds: number;
  minutes: number;
  hour: number;
  minute: number;
  dayNumber: number | null;
};

function partsFor(date: Date) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: CONFERENCE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
  };
}

export function kathmanduNow(date = new Date()): KathmanduNow {
  const p = partsFor(date);
  const iso = `${p.year}-${p.month}-${p.day}`;
  const conferenceDay =
    CONFERENCE_DAYS.find((d) => d.date === iso)?.day ?? null;
  return {
    date: iso,
    time: `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`,
    seconds: p.second,
    minutes: p.hour * 60 + p.minute,
    hour: p.hour,
    minute: p.minute,
    dayNumber: conferenceDay,
  };
}

/**
 * The "active day" is used by schedule highlights, meal unlock windows and
 * gate attendance. During the conference it follows the real date. Before or
 * after the event a Master/Secretariat admin can set a manual override for
 * testing and rehearsals.
 */
export function resolveActiveDay(
  override: number | string | null | undefined,
  now = kathmanduNow(),
): number {
  if (now.dayNumber) return now.dayNumber;
  const parsed = Number(override);
  if (parsed === 1 || parsed === 2 || parsed === 3) return parsed;
  return 1;
}

export function conferenceDayInfo(day: number) {
  return (
    CONFERENCE_DAYS.find((d) => d.day === day) ?? {
      day: 1,
      date: "2026-12-18",
      label: "Dec 18",
      weekday: "Friday",
    }
  );
}

export function parseTimeToMinutes(time: string | null | undefined): number {
  if (!time) return 0;
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatTime12(time: string | null | undefined): string {
  if (!time) return "—";
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${period}`;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: CONFERENCE_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatTimeOfDay(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: CONFERENCE_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export type EventTiming = {
  start_time: string;
  end_time: string;
};

export function eventIsLive(
  event: EventTiming,
  activeDay: number,
  eventDay: number,
  now = kathmanduNow(),
) {
  if (activeDay !== eventDay) return false;
  const start = parseTimeToMinutes(event.start_time);
  const end = parseTimeToMinutes(event.end_time);
  return now.minutes >= start && now.minutes <= end;
}

/** Meal QR codes unlock exactly 30 minutes before the meal starts. */
export const MEAL_UNLOCK_MINUTES = 30;

export function mealWindow(event: EventTiming) {
  const start = parseTimeToMinutes(event.start_time);
  const end = parseTimeToMinutes(event.end_time);
  return {
    start,
    end,
    unlock: Math.max(0, start - MEAL_UNLOCK_MINUTES),
  };
}

export function nextEvent<T extends EventTiming & { day_number: number }>(
  events: T[],
  activeDay: number,
  now = kathmanduNow(),
): T | null {
  return (
    events
      .filter(
        (event) =>
          event.day_number === activeDay &&
          parseTimeToMinutes(event.start_time) > now.minutes,
      )
      .sort(
        (a, b) =>
          parseTimeToMinutes(a.start_time) - parseTimeToMinutes(b.start_time),
      )[0] ?? null
  );
}

export function liveEvent<T extends EventTiming & { day_number: number }>(
  events: T[],
  activeDay: number,
  now = kathmanduNow(),
): T | null {
  return (
    events
      .filter(
        (event) =>
          event.day_number === activeDay &&
          eventIsLive(event, activeDay, event.day_number, now),
      )
      .sort(
        (a, b) =>
          parseTimeToMinutes(a.start_time) - parseTimeToMinutes(b.start_time),
      )[0] ?? null
  );
}
