"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { AutoSaveBadge } from "@/components/ui/AutoSaveBadge";
import { useAutoSave } from "@/lib/useAutoSave";
import { MEAL_LABELS, type EventCategory, type MealType } from "@/lib/constants";
import { formatTime12, parseTimeToMinutes } from "@/lib/time";
import { CONFERENCE_DAYS } from "@/lib/constants";

export type ScheduleRow = {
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

type FormValues = {
  day_number: number;
  start_time: string;
  end_time: string;
  title: string;
  location: string;
  category: EventCategory;
  meal_type: MealType | "NONE";
};

const empty: FormValues = {
  day_number: 1,
  start_time: "09:00",
  end_time: "10:00",
  title: "",
  location: "",
  category: "COMMITTEE",
  meal_type: "NONE",
};

const categoryTone: Record<EventCategory, string> = {
  COMMITTEE: "bg-cyan-pale text-cyan-brand",
  MEAL: "bg-emerald-brand/10 text-emerald-300",
  SOCIAL: "bg-cream text-amber-300",
  CEREMONY: "bg-white/[0.05] text-cyan-brand",
};

export function ScheduleManager({
  initialEvents,
  activeDay,
}: {
  initialEvents: ScheduleRow[];
  activeDay: number;
}) {
  const [events, setEvents] = useState(initialEvents);
  const [day, setDay] = useState(activeDay);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleRow | null>(null);
  const [form, setForm] = useState<FormValues>(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ScheduleRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const autoSave = useAutoSave();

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

  function openCreate() {
    autoSave.reset();
    setEditing(null);
    setForm({ ...empty, day_number: day });
    setError(null);
    setFormOpen(true);
  }

  function openEdit(event: ScheduleRow) {
    autoSave.reset();
    setEditing(event);
    setForm({
      day_number: event.day_number,
      start_time: event.start_time.slice(0, 5),
      end_time: event.end_time.slice(0, 5),
      title: event.title,
      location: event.location,
      category: event.category,
      meal_type: event.meal_type,
    });
    setError(null);
    setFormOpen(true);
  }

  function validateForm(values: FormValues): string | null {
    if (values.title.trim().length < 2) return "Enter an event title.";
    if (values.start_time >= values.end_time) {
      return "End time must be after the start time.";
    }
    if (values.category === "MEAL" && values.meal_type === "NONE") {
      return "Choose which meal this event serves.";
    }
    if (values.category !== "MEAL" && values.meal_type !== "NONE") {
      return "Only meal events can have a meal type.";
    }
    return null;
  }

  function persistEdit(next: FormValues, delay = 400) {
    if (!editing) return;
    const targetId = editing.id;
    const validationError = validateForm(next);
    if (validationError) {
      setError(validationError);
      autoSave.cancel();
      return;
    }
    setError(null);
    autoSave.schedule(async () => {
      const response = await fetch(`/api/admin/schedule/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = (await response.json()) as {
        event?: ScheduleRow;
        error?: string;
      };
      if (!response.ok || !data.event) {
        const message = data.error || "Could not save the event.";
        setError(message);
        return message;
      }
      setEditing((current) => (current?.id === data.event!.id ? data.event! : current));
      setEvents((current) =>
        current.map((item) => (item.id === data.event!.id ? data.event! : item)),
      );
      setDay(data.event.day_number);
      return null;
    }, delay);
  }

  function updateForm(patch: Partial<FormValues>, immediate = false) {
    setForm((current) => {
      const next = { ...current, ...patch };
      if (editing) persistEdit(next, immediate ? 0 : 400);
      return next;
    });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.title.trim().length < 2) return setError("Enter an event title.");
    if (form.start_time >= form.end_time) {
      return setError("End time must be after the start time.");
    }
    if (form.category === "MEAL" && form.meal_type === "NONE") {
      return setError("Choose which meal this event serves.");
    }
    if (form.category !== "MEAL" && form.meal_type !== "NONE") {
      return setError("Only meal events can have a meal type.");
    }
    setSaving(true);
    try {
      const response = await fetch(
        editing ? `/api/admin/schedule/${editing.id}` : "/api/admin/schedule",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const data = (await response.json()) as {
        event?: ScheduleRow;
        error?: string;
      };
      if (!response.ok || !data.event) {
        setError(data.error || "Could not save the event.");
        return;
      }
      setEvents((current) =>
        editing
          ? current.map((item) => (item.id === data.event!.id ? data.event! : item))
          : [...current, data.event!],
      );
      setDay(data.event.day_number);
      setFormOpen(false);
      setFlash(editing ? "Event updated." : "Event added to the schedule.");
      window.setTimeout(() => setFlash(null), 3000);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/admin/schedule/${deleting.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setError(data.error || "Could not delete the event.");
        return;
      }
      setEvents((current) => current.filter((item) => item.id !== deleting.id));
      setDeleting(null);
      setFlash("Event removed.");
      window.setTimeout(() => setFlash(null), 3000);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Conference agenda</p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Schedule
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Edits save instantly to the database and power the public and portal
            agendas.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary btn-sm self-start">
          <Plus className="h-3.5 w-3.5" />
          Add event
        </button>
      </header>

      {flash && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-brand/30 bg-emerald-brand/10 px-4 py-2.5 text-[12px] font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {flash}
        </div>
      )}

      <div className="inline-flex w-full rounded-full border border-line bg-surface p-1 shadow-sm sm:w-auto">
        {CONFERENCE_DAYS.map((item) => (
          <button
            key={item.day}
            type="button"
            onClick={() => setDay(item.day)}
            className={`flex-1 whitespace-nowrap rounded-full px-4 py-2 text-[12.5px] font-semibold transition sm:flex-none ${
              day === item.day
                ? "bg-frost text-[#0A0B0E] shadow-sm"
                : "text-muted hover:bg-mist hover:text-primary"
            }`}
          >
            Day {item.day}
            <span className="ml-1.5 hidden text-[11px] opacity-70 sm:inline">
              {item.label}
            </span>
            {activeDay === item.day && (
              <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-cyan-brand align-middle" />
            )}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="eyebrow">
              Day {day} · {dayEvents.length}{" "}
              {dayEvents.length === 1 ? "event" : "events"}
            </p>
            <h2 className="mt-1 text-[19px] font-bold tracking-tight text-primary">
              {CONFERENCE_DAYS.find((item) => item.day === day)?.weekday},{" "}
              {CONFERENCE_DAYS.find((item) => item.day === day)?.label}
            </h2>
          </div>
          <CalendarDays className="h-5 w-5 text-faint" />
        </div>
        <div className="divide-y divide-line">
          {dayEvents.map((event) => (
            <div key={event.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
              <div className="w-[72px] shrink-0">
                <p className="text-[12px] font-bold text-primary">
                  {formatTime12(event.start_time)}
                </p>
                <p className="text-[10.5px] text-subtle">
                  {formatTime12(event.end_time)}
                </p>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-[13.5px] font-semibold text-primary">
                    {event.title}
                  </p>
                  <span className={`pill ${categoryTone[event.category]}`}>
                    {event.category.toLowerCase()}
                  </span>
                  {event.category === "MEAL" && event.meal_type !== "NONE" && (
                    <span className="pill bg-surface text-muted ring-1 ring-line">
                      <UtensilsCrossed className="h-3 w-3" />
                      {MEAL_LABELS[event.meal_type as MealType]}
                    </span>
                  )}
                </div>
                {event.location && (
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-subtle">
                    <MapPin className="h-3 w-3" />
                    {event.location}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(event)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-mist hover:text-primary"
                  title="Edit"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(event)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-alert/10 hover:text-alert"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
          {dayEvents.length === 0 && (
            <div className="px-5 py-14 text-center">
              <Clock3 className="mx-auto h-6 w-6 text-faint" />
              <p className="mt-3 text-[13px] font-semibold text-secondary">
                No events on Day {day}
              </p>
              <button
                type="button"
                onClick={openCreate}
                className="btn-secondary btn-sm mt-3"
              >
                <Plus className="h-3.5 w-3.5" /> Add the first event
              </button>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit event" : "Add event"}
        subtitle="Times use the 24-hour clock and Kathmandu time."
        footer={
          <div className="flex items-center justify-between gap-3">
            {editing ? (
              <AutoSaveBadge status={autoSave.status} idleLabel="Changes save as you type" />
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              {editing ? (
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={() => {
                    autoSave.reset();
                    setFormOpen(false);
                  }}
                >
                  Done
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => setFormOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    form="schedule-form"
                    className="btn-primary btn-sm"
                    disabled={saving}
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    {saving ? "Saving…" : "Add event"}
                  </button>
                </>
              )}
            </div>
          </div>
        }
      >
        <form id="schedule-form" onSubmit={save} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-alert/20 bg-alert/[0.06] px-3.5 py-2.5 text-[12px] text-red-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          )}
          <div>
            <label htmlFor="schedule-manager-1" className="label">Title *</label>
            <input id="schedule-manager-1"
              className="input"
              value={form.title}
              onChange={(event) => updateForm({ title: event.target.value })}
              placeholder="e.g. Committee Session II"
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="schedule-manager-2" className="label">Day</label>
              <select id="schedule-manager-2"
                className="select"
                value={form.day_number}
                onChange={(event) =>
                  updateForm({ day_number: Number(event.target.value) }, true)
                }
              >
                {CONFERENCE_DAYS.map((item) => (
                  <option key={item.day} value={item.day}>
                    Day {item.day}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="schedule-manager-3" className="label">Start</label>
              <input id="schedule-manager-3"
                type="time"
                className="input"
                value={form.start_time}
                onChange={(event) => updateForm({ start_time: event.target.value })}
              />
            </div>
            <div>
              <label htmlFor="schedule-manager-4" className="label">End</label>
              <input id="schedule-manager-4"
                type="time"
                className="input"
                value={form.end_time}
                onChange={(event) => updateForm({ end_time: event.target.value })}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="schedule-manager-5" className="label">Category</label>
              <select id="schedule-manager-5"
                className="select"
                value={form.category}
                onChange={(event) => {
                  const category = event.target.value as EventCategory;
                  updateForm(
                    {
                      category,
                      meal_type: category === "MEAL" ? "BREAKFAST" : "NONE",
                    },
                    true,
                  );
                }}
              >
                <option value="COMMITTEE">Committee</option>
                <option value="MEAL">Meal</option>
                <option value="SOCIAL">Social</option>
                <option value="CEREMONY">Ceremony</option>
              </select>
            </div>
            <div>
              <label htmlFor="schedule-manager-6" className="label">Meal type</label>
              <select id="schedule-manager-6"
                className="select"
                value={form.meal_type}
                disabled={form.category !== "MEAL"}
                onChange={(event) =>
                  updateForm(
                    { meal_type: event.target.value as MealType | "NONE" },
                    true,
                  )
                }
              >
                <option value="NONE">None</option>
                <option value="BREAKFAST">Breakfast</option>
                <option value="LUNCH">Lunch</option>
                <option value="DINNER">Dinner</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="schedule-manager-7" className="label">Location</label>
            <input id="schedule-manager-7"
              className="input"
              value={form.location}
              onChange={(event) => updateForm({ location: event.target.value })}
              placeholder="e.g. Academic Block, Room 204"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete event?"
        message={
          deleting
            ? `Remove “${deleting.title}” from Day ${deleting.day_number}? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete event"
        danger
        busy={deleteBusy}
        onConfirm={remove}
      />
    </div>
  );
}
