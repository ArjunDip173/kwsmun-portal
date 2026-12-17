import { getDb } from "./db";
import { getActiveDay, getActiveAnnouncement, getPortalUrl } from "./settings";
import {
  conferenceDayInfo,
  eventIsLive,
  formatTime12,
  kathmanduNow,
  liveEvent,
  mealWindow,
  minutesToTime,
  nextEvent,
} from "./time";
import { mealEvent } from "./meals";
import { delegateAttendanceDays } from "./reports";
import type { Delegate, ScheduleEvent } from "./types";
import type { MealType } from "./constants";

export type PortalMeal = {
  id: number;
  dayNumber: number;
  mealType: MealType;
  status: "LOCKED" | "AVAILABLE" | "REDEEMED" | "CLOSED";
  qrToken: string;
  redeemedAt: string | null;
  startTime: string | null;
  endTime: string | null;
  unlockTime: string | null;
  startLabel: string | null;
  endLabel: string | null;
  unlockLabel: string | null;
};

export function buildPortalStatus(delegate: Delegate) {
  const db = getDb();
  const activeDay = getActiveDay();
  const now = kathmanduNow();
  const dayInfo = conferenceDayInfo(activeDay);

  const vouchers = db
    .prepare(
      `SELECT * FROM meal_vouchers WHERE delegate_id = ? AND day_number = ?
       ORDER BY CASE meal_type WHEN 'BREAKFAST' THEN 1 WHEN 'LUNCH' THEN 2 WHEN 'DINNER' THEN 3 END`,
    )
    .all(delegate.id, activeDay) as Array<{
    id: number;
    day_number: number;
    meal_type: MealType;
    qr_token: string;
    status: "LOCKED" | "AVAILABLE" | "REDEEMED";
    redeemed_at: string | null;
  }>;

  const meals: PortalMeal[] = vouchers.map((voucher) => {
    const event = mealEvent(activeDay, voucher.meal_type);
    const window = event ? mealWindow(event) : null;
    let status: PortalMeal["status"];
    if (voucher.status === "REDEEMED") {
      status = "REDEEMED";
    } else if (!event) {
      status = "LOCKED";
    } else if (now.minutes > window!.end) {
      status = "CLOSED";
    } else if (now.minutes >= window!.unlock) {
      status = "AVAILABLE";
    } else {
      status = "LOCKED";
    }
    return {
      id: voucher.id,
      dayNumber: activeDay,
      mealType: voucher.meal_type,
      status,
      qrToken: voucher.qr_token,
      redeemedAt: voucher.redeemed_at,
      startTime: event?.start_time ?? null,
      endTime: event?.end_time ?? null,
      unlockTime: window ? minutesToTime(window.unlock) : null,
      startLabel: event ? formatTime12(event.start_time) : null,
      endLabel: event ? formatTime12(event.end_time) : null,
      unlockLabel: window ? formatTime12(minutesToTime(window.unlock)) : null,
    };
  });

  // The meal to show next: ready now, or still to unlock. Missed (closed) meals and
  // meals with no event on the schedule are skipped.
  const nextUnredeemed = meals.find(
    (meal) => meal.status === "AVAILABLE" || (meal.status === "LOCKED" && meal.unlockLabel),
  );
  const latestRedeemed = [...meals]
    .reverse()
    .find((meal) => meal.status === "REDEEMED");

  const events = db
    .prepare(
      "SELECT * FROM schedule_events WHERE day_number = ? ORDER BY start_time ASC",
    )
    .all(activeDay) as ScheduleEvent[];

  const todayLive = liveEvent(events, activeDay, now);
  const todayNext = nextEvent(events, activeDay, now);

  const attendance = db
    .prepare(
      "SELECT day_number, checked_in_at FROM gate_attendance WHERE delegate_id = ? ORDER BY day_number",
    )
    .all(delegate.id) as Array<{ day_number: number; checked_in_at: string }>;

  const daysPresent = delegateAttendanceDays(delegate.id);

  const hostelLogs = db
    .prepare(
      "SELECT * FROM hostel_logs WHERE delegate_id = ? ORDER BY timestamp DESC LIMIT 8",
    )
    .all(delegate.id) as Array<{
    id: number;
    action: "ENTRY" | "EXIT";
    timestamp: string;
    notes: string;
  }>;

  return {
    now: {
      time: now.time,
      seconds: now.seconds,
      timezone: "Asia/Kathmandu",
    },
    activeDay,
    dayInfo,
    conference: {
      portalUrl: getPortalUrl(),
      dates: "December 18–20, 2026",
    },
    delegate: {
      id: delegate.id,
      code: delegate.delegate_code,
      name: delegate.full_name,
      email: delegate.email,
      phone: delegate.phone,
      school: delegate.school,
      committee: delegate.committee,
      portfolio: delegate.portfolio,
      packageType: delegate.package_type,
      dietary: delegate.dietary,
      allergyNotes: delegate.allergy_medical_notes,
      busRoute: delegate.bus_route,
      hostelWing: delegate.hostel_wing,
      roomNumber: delegate.room_number,
      guardianContact: delegate.guardian_contact,
      hostelStatus: delegate.hostel_status,
      lastHostelActionAt: delegate.last_hostel_action_at,
      gateToken: delegate.gate_qr_token,
    },
    attendance,
    daysPresent,
    certificateEligible: [1, 2, 3].every((day) => daysPresent.includes(day)),
    checkedInToday: attendance.some((row) => row.day_number === activeDay),
    checkedInAt:
      attendance.find((row) => row.day_number === activeDay)?.checked_in_at ??
      null,
    meals,
    nextUnredeemed,
    latestRedeemed,
    events: events.map((event) => ({
      ...event,
      live: eventIsLive(event, activeDay, event.day_number, now),
    })),
    todayLive,
    todayNext,
    hostelLogs,
    announcement: getActiveAnnouncement(),
    canSeeHostel: delegate.package_type === "RESIDENTIAL",
  };
}

export type PortalStatus = ReturnType<typeof buildPortalStatus>;
