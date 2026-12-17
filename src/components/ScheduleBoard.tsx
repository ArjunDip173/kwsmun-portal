"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock,
  MapPin,
  Radio,
  UtensilsCrossed,
} from "lucide-react";
import { CONFERENCE_DAYS, type EventCategory, type MealType } from "@/lib/constants";
import {
  eventIsLive,
  formatTime12,
  kathmanduNow,
  parseTimeToMinutes,
} from "@/lib/time";

export type ScheduleEventItem = {
  id: number;
  day_number: number;
  date_label: string;
  start_time: string;
  end_time: string;
  title: string;
  location: string;
  category: EventCategory;
  meal_type: MealType | "NONE";
};

const categoryStyle: Record<EventCategory, string> = {
  COMMITTEE: "bg-cyan-pale text-cyan-brand",
  MEAL: "bg-emerald-brand/10 text-emerald-300",
  SOCIAL: "bg-cream text-amber-300",
  CEREMONY: "bg-white/[0.05] text-cyan-brand",
};

const categoryLabel: Record<EventCategory, string> = {
  COMMITTEE: "Committee",
  MEAL: "Meal",
  SOCIAL: "Social",
  CEREMONY: "Ceremony",
};

export function ScheduleBoard({
  events,
  defaultDay,
  showDayHeader = true,
}: {
  events: ScheduleEventItem[];
  defaultDay: number;
  showDayHeader?: boolean;
}) {
  const [day, setDay] = useState(defaultDay);
  const [tick, setTick] = useState(() => kathmanduNow());

  useEffect(() => {
    const timer = setInterval(() => setTick(kathmanduNow()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setDay(defaultDay);
  }, [defaultDay]);

  const dayInfo = CONFERENCE_DAYS.find((item) => item.day === day);
  const dayEvents = useMemo(
    () =>
      events
        .filter((event) => event.day_number === day)
        .sort(
          (a, b) =>
            parseTimeToMinutes(a.start_time) - parseTimeToMinutes(b.start_time),
        ),
    [events, day],
  );
  const liveCount = dayEvents.filter((event) =>
    eventIsLive(event, day, event.day_number, tick),
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-full rounded-full border border-white/10 bg-white/[0.04] p-1 shadow-sm backdrop-blur-xl sm:w-auto">
          {CONFERENCE_DAYS.map((item) => {
            const active = day === item.day;
            const isToday = defaultDay === item.day;
            return (
              <button
                key={item.day}
                type="button"
                onClick={() => setDay(item.day)}
                className={`relative flex-1 whitespace-nowrap rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition sm:flex-none sm:px-5 ${
                  active
                    ? "bg-frost text-[#0A0B0E] shadow-sm"
                    : "text-muted hover:bg-mist hover:text-primary"
                }`}
              >
                Day {item.day}
                <span
                  className={`ml-1.5 hidden sm:inline ${
                    active ? "text-white/70" : "text-subtle"
                  }`}
                >
                  {item.label}
                </span>
                {isToday && !active && (
                  <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-cyan-brand align-middle" />
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3 text-[12px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" />
            {dayInfo?.weekday}, {dayInfo?.label}, 2026
          </span>
          {liveCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-pale px-2.5 py-1 font-semibold text-cyan-brand">
              <Radio className="h-3 w-3" />
              {liveCount} live now
            </span>
          )}
        </div>
      </div>

      {showDayHeader && (
        <div className="flex items-end justify-between gap-4">
          <div>
            <h3 className="text-[22px] font-bold tracking-tight text-primary">
              Day {day} · {dayInfo?.label}
            </h3>
            <p className="mt-0.5 text-[13px] text-muted">
              {dayEvents.length} scheduled {dayEvents.length === 1 ? "event" : "events"}
            </p>
          </div>
          {defaultDay === day && (
            <span className="pill bg-cyan-brand/20 text-cyan-brand">Today</span>
          )}
        </div>
      )}

      <div key={day} className="stagger space-y-2.5">
        {dayEvents.length === 0 && (
          <div className="card px-6 py-12 text-center">
            <CalendarDays className="mx-auto h-6 w-6 text-faint" />
            <p className="mt-3 text-[14px] font-semibold text-secondary">
              No events scheduled for this day
            </p>
            <p className="mt-1 text-[12.5px] text-subtle">
              The Secretariat can add events from the admin schedule editor.
            </p>
          </div>
        )}
        {dayEvents.map((event) => {
          const live = eventIsLive(event, day, event.day_number, tick);
          return (
            <div
              key={event.id}
              className={`card group flex gap-4 px-4 py-4 sm:px-5 ${
                live ? "border-cyan-brand/35 bg-cyan-brand/[0.04]" : ""
              }`}
            >
              <div className="w-[62px] shrink-0 sm:w-[76px]">
                <p className="text-[12.5px] font-bold text-primary">
                  {formatTime12(event.start_time)}
                </p>
                <p className="mt-0.5 text-[11px] text-subtle">
                  {formatTime12(event.end_time)}
                </p>
                {live && (
                  <span className="mt-2 inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-cyan-brand">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-brand opacity-75" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-brand" />
                    </span>
                    Live
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-[14.5px] font-semibold text-primary">
                    {event.title}
                  </h4>
                  <span
                    className={`pill ${categoryStyle[event.category]}`}
                  >
                    {categoryLabel[event.category]}
                  </span>
                  {event.category === "MEAL" && event.meal_type !== "NONE" && (
                    <span className="pill bg-surface text-muted ring-1 ring-line">
                      <UtensilsCrossed className="h-3 w-3" />
                      {event.meal_type.toLowerCase()}
                    </span>
                  )}
                </div>
                {event.location && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12.5px] text-muted">
                    <MapPin className="h-3.5 w-3.5 text-subtle" />
                    {event.location}
                  </p>
                )}
                {event.category === "MEAL" && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-mist px-2 py-0.5 text-[10.5px] font-medium text-muted">
                    <Clock className="h-3 w-3" />
                    Voucher unlocks 30 min before start
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
