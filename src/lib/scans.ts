import { getDb } from "./db";
import {
  getDelegate,
  getDelegateByGateToken,
  PERSON_ORDER,
  getMealByToken,
  likePattern,
} from "./delegates";
import { getActiveDay } from "./settings";
import { formatTime12, kathmanduNow, mealWindow } from "./time";
import { mealEvent } from "./meals";
import type { Delegate, MealVoucher } from "./types";
import type { MealType } from "./constants";

export type ScanDelegate = Pick<
  Delegate,
  | "id"
  | "delegate_code"
  | "person_type"
  | "full_name"
  | "school"
  | "committee"
  | "portfolio"
  | "package_type"
  | "dietary"
  | "allergy_medical_notes"
  | "hostel_wing"
  | "room_number"
  | "hostel_status"
  | "last_hostel_action_at"
  | "phone"
  | "guardian_contact"
  | "bus_route"
>;

export function publicDelegate(delegate: Delegate): ScanDelegate {
  return {
    id: delegate.id,
    delegate_code: delegate.delegate_code,
    person_type: delegate.person_type,
    full_name: delegate.full_name,
    school: delegate.school,
    committee: delegate.committee,
    portfolio: delegate.portfolio,
    package_type: delegate.package_type,
    dietary: delegate.dietary,
    allergy_medical_notes: delegate.allergy_medical_notes,
    hostel_wing: delegate.hostel_wing,
    room_number: delegate.room_number,
    hostel_status: delegate.hostel_status,
    last_hostel_action_at: delegate.last_hostel_action_at,
    phone: delegate.phone,
    guardian_contact: delegate.guardian_contact,
    bus_route: delegate.bus_route,
  };
}

/**
 * Data minimisation for volunteers: each scanner station only receives the
 * personal details its job needs. Secretariat and Master see everything.
 *   gate     -> no medical notes, phone numbers or guardian contacts
 *   catering -> dietary + allergy notes only
 *   hostel   -> room and guardian contact, no medical notes
 */
export function redactForStation<T extends { status: string }>(
  result: T,
  session: { role: string; scannerType: string | null },
): T {
  if (session.role !== "SCANNER_ADMIN" || !("delegate" in result)) return result;
  const delegate = (result as unknown as { delegate?: ScanDelegate }).delegate;
  if (!delegate) return result;
  return { ...result, delegate: redactDelegate(delegate, session.scannerType) };
}

export function redactDelegate(
  delegate: ScanDelegate,
  scannerType: string | null,
): ScanDelegate {
  const copy = { ...delegate };
  if (scannerType !== "CATERING") copy.allergy_medical_notes = "";
  if (scannerType !== "HOSTEL") {
    copy.guardian_contact = "";
    copy.phone = "";
  }
  if (scannerType === "CATERING") copy.room_number = "";
  return copy;
}

/* ------------------------------------------------------------------ */
/* Gate                                                                */
/* ------------------------------------------------------------------ */

export type GateScanResult =
  | {
      status: "OK";
      delegate: ScanDelegate;
      checkedInAt: string;
      dayNumber: number;
    }
  | {
      status: "ALREADY";
      delegate: ScanDelegate;
      checkedInAt: string;
      dayNumber: number;
    }
  | { status: "NOT_FOUND" }
  | { status: "INVALID_DAY" };

export function gateScan(
  token: string,
  adminId: number,
  dayNumber: number,
  method: "QR_SCAN" | "MANUAL" = "QR_SCAN",
): GateScanResult {
  if (![1, 2, 3].includes(dayNumber)) return { status: "INVALID_DAY" };
  const delegate = getDelegateByGateToken(token);
  return gateCheckIn(delegate, adminId, dayNumber, method);
}

export function gateManualCheckIn(
  delegateId: number,
  adminId: number,
  dayNumber: number,
): GateScanResult {
  const delegate = getDelegate(delegateId);
  return gateCheckIn(delegate, adminId, dayNumber, "MANUAL");
}

function gateCheckIn(
  delegate: Delegate | undefined,
  adminId: number,
  dayNumber: number,
  method: "QR_SCAN" | "MANUAL",
): GateScanResult {
  if (!delegate) return { status: "NOT_FOUND" };
  const db = getDb();
  const run = db.transaction(() => {
    const existing = db
      .prepare(
        "SELECT checked_in_at FROM gate_attendance WHERE delegate_id = ? AND day_number = ?",
      )
      .get(delegate.id, dayNumber) as { checked_in_at: string } | undefined;
    if (existing) {
      return {
        status: "ALREADY" as const,
        delegate: publicDelegate(delegate),
        checkedInAt: existing.checked_in_at,
        dayNumber,
      };
    }
    const checkedInAt = new Date().toISOString();
    db.prepare(
      `INSERT INTO gate_attendance
        (delegate_id, day_number, checked_in_at, verified_by_admin_id, method)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(delegate.id, dayNumber, checkedInAt, adminId, method);
    db.prepare(
      "INSERT INTO audit_logs (admin_id, action_type, target_info, timestamp) VALUES (?, ?, ?, ?)",
    ).run(
      adminId,
      method === "MANUAL" ? "GATE_MANUAL_CHECKIN" : "GATE_QR_CHECKIN",
      `${delegate.delegate_code} · Day ${dayNumber}`,
      checkedInAt,
    );
    return {
      status: "OK" as const,
      delegate: publicDelegate(delegate),
      checkedInAt,
      dayNumber,
    };
  });
  return run();
}

/* ------------------------------------------------------------------ */
/* Meals                                                               */
/* ------------------------------------------------------------------ */

export type MealScanResult =
  | {
      status: "OK";
      delegate: ScanDelegate;
      mealType: MealType;
      dayNumber: number;
      redeemedAt: string;
      alreadyRedeemed: false;
      nextMealLabel: string | null;
    }
  | {
      status: "ALREADY";
      delegate: ScanDelegate;
      mealType: MealType;
      dayNumber: number;
      redeemedAt: string;
      alreadyRedeemed: true;
    }
  | {
      status: "NOT_OPEN";
      reason: "WRONG_DAY" | "NOT_YET_OPEN" | "WINDOW_CLOSED" | "NO_SCHEDULE";
      delegate: ScanDelegate;
      mealType: MealType;
      dayNumber: number;
      unlockAt?: string;
      endAt?: string;
    }
  | { status: "NOT_FOUND" };

export function mealScan(token: string, adminId: number): MealScanResult {
  const voucher = getMealByToken(token);
  if (!voucher) return { status: "NOT_FOUND" };
  return redeemVoucher(voucher, adminId);
}

export function redeemMealManually(
  delegateId: number,
  mealType: MealType,
  dayNumber: number,
  adminId: number,
): MealScanResult {
  const db = getDb();
  const voucher = db
    .prepare(
      "SELECT * FROM meal_vouchers WHERE delegate_id = ? AND day_number = ? AND meal_type = ?",
    )
    .get(delegateId, dayNumber, mealType) as MealVoucher | undefined;
  if (!voucher) return { status: "NOT_FOUND" };
  return redeemVoucher(voucher, adminId, true);
}

function redeemVoucher(
  voucher: MealVoucher,
  adminId: number,
  overrideWindow = false,
): MealScanResult {
  const db = getDb();
  const delegate = getDelegate(voucher.delegate_id);
  if (!delegate) return { status: "NOT_FOUND" };

  if (voucher.status === "REDEEMED") {
    return {
      status: "ALREADY",
      delegate: publicDelegate(delegate),
      mealType: voucher.meal_type,
      dayNumber: voucher.day_number,
      redeemedAt: voucher.redeemed_at || "",
      alreadyRedeemed: true,
    };
  }

  const activeDay = getActiveDay();
  if (voucher.day_number !== activeDay) {
    return {
      status: "NOT_OPEN",
      reason: "WRONG_DAY",
      delegate: publicDelegate(delegate),
      mealType: voucher.meal_type,
      dayNumber: voucher.day_number,
    };
  }

  const event = mealEvent(voucher.day_number, voucher.meal_type);
  if (!event) {
    return {
      status: "NOT_OPEN",
      reason: "NO_SCHEDULE",
      delegate: publicDelegate(delegate),
      mealType: voucher.meal_type,
      dayNumber: voucher.day_number,
    };
  }

  const now = kathmanduNow();
  const window = mealWindow(event);
  if (!overrideWindow) {
    if (now.minutes < window.unlock) {
      return {
        status: "NOT_OPEN",
        reason: "NOT_YET_OPEN",
        delegate: publicDelegate(delegate),
        mealType: voucher.meal_type,
        dayNumber: voucher.day_number,
        unlockAt: event.start_time,
        endAt: event.end_time,
      };
    }
    if (now.minutes > window.end) {
      return {
        status: "NOT_OPEN",
        reason: "WINDOW_CLOSED",
        delegate: publicDelegate(delegate),
        mealType: voucher.meal_type,
        dayNumber: voucher.day_number,
        unlockAt: event.start_time,
        endAt: event.end_time,
      };
    }
  }

  const redeemedAt = new Date().toISOString();
  const run = db.transaction(() => {
    const update = db
      .prepare(
        `UPDATE meal_vouchers
         SET status = 'REDEEMED', redeemed_at = ?, scanned_by_admin_id = ?
         WHERE id = ? AND status != 'REDEEMED'`,
      )
      .run(redeemedAt, adminId, voucher.id);
    if (update.changes !== 1) {
      const latest = db
        .prepare("SELECT * FROM meal_vouchers WHERE id = ?")
        .get(voucher.id) as MealVoucher;
      return {
        status: "ALREADY" as const,
        delegate: publicDelegate(delegate),
        mealType: voucher.meal_type,
        dayNumber: voucher.day_number,
        redeemedAt: latest.redeemed_at || "",
        alreadyRedeemed: true as const,
      };
    }
    db.prepare(
      "UPDATE meal_vouchers SET status = 'AVAILABLE' WHERE status = 'LOCKED' AND delegate_id = ? AND day_number = ?",
    ).run(delegate.id, voucher.day_number);
    db.prepare(
      "INSERT INTO audit_logs (admin_id, action_type, target_info, timestamp) VALUES (?, ?, ?, ?)",
    ).run(
      adminId,
      overrideWindow ? "MEAL_MANUAL_REDEEM" : "MEAL_QR_REDEEM",
      `${delegate.delegate_code} · Day ${voucher.day_number} · ${voucher.meal_type}`,
      redeemedAt,
    );
    return {
      status: "OK" as const,
      delegate: publicDelegate(delegate),
      mealType: voucher.meal_type,
      dayNumber: voucher.day_number,
      redeemedAt,
      alreadyRedeemed: false as const,
      nextMealLabel: nextMealLabel(delegate.id, voucher.day_number),
    };
  });
  return run();
}

function nextMealLabel(delegateId: number, day: number): string | null {
  const db = getDb();
  const firstWaiting = db
    .prepare(
      `SELECT meal_type FROM meal_vouchers
       WHERE delegate_id = ? AND day_number = ? AND status != 'REDEEMED'
       ORDER BY CASE meal_type WHEN 'BREAKFAST' THEN 1 WHEN 'LUNCH' THEN 2 WHEN 'DINNER' THEN 3 END
       LIMIT 1`,
    )
    .get(delegateId, day) as { meal_type: MealType } | undefined;
  if (firstWaiting) {
    const event = mealEvent(day, firstWaiting.meal_type);
    return event
      ? formatTime12(event.start_time)
      : firstWaiting.meal_type;
  }
  if (day < 3) return `Day ${day + 1} breakfast`;
  return null;
}

/* ------------------------------------------------------------------ */
/* Hostel                                                              */
/* ------------------------------------------------------------------ */

export type HostelScanResult =
  | {
      status: "OK";
      action: "ENTRY" | "EXIT";
      delegate: ScanDelegate;
      timestamp: string;
    }
  | {
      status: "PASSBACK";
      action: "ENTRY";
      delegate: ScanDelegate;
      since: string | null;
    }
  | {
      status: "INVALID_EXIT";
      action: "EXIT";
      delegate: ScanDelegate;
    }
  | { status: "NOT_RESIDENTIAL"; delegate: ScanDelegate }
  | { status: "NOT_FOUND" };

export function hostelScan(
  token: string,
  adminId: number,
  mode: "ENTRY" | "EXIT",
): HostelScanResult {
  const delegate = getDelegateByGateToken(token);
  return hostelAction(delegate, adminId, mode);
}

export function hostelManualAction(
  delegateId: number,
  adminId: number,
  mode: "ENTRY" | "EXIT",
): HostelScanResult {
  const delegate = getDelegate(delegateId);
  return hostelAction(delegate, adminId, mode);
}

function hostelAction(
  delegate: Delegate | undefined,
  adminId: number,
  mode: "ENTRY" | "EXIT",
): HostelScanResult {
  if (!delegate) return { status: "NOT_FOUND" };
  if (delegate.package_type !== "RESIDENTIAL") {
    return { status: "NOT_RESIDENTIAL", delegate: publicDelegate(delegate) };
  }
  if (mode === "ENTRY" && delegate.hostel_status === "IN") {
    return {
      status: "PASSBACK",
      action: "ENTRY",
      delegate: publicDelegate(delegate),
      since: delegate.last_hostel_action_at,
    };
  }
  if (mode === "EXIT" && delegate.hostel_status === "OUT") {
    return {
      status: "INVALID_EXIT",
      action: "EXIT",
      delegate: publicDelegate(delegate),
    };
  }

  const db = getDb();
  const timestamp = new Date().toISOString();
  const run = db.transaction((): HostelScanResult => {
    // Conditional update: only flips the status if it is still what we read,
    // so two simultaneous scans cannot both succeed.
    const changed = db
      .prepare(
        "UPDATE delegates SET hostel_status = ?, last_hostel_action_at = ?, updated_at = ? WHERE id = ? AND hostel_status = ?",
      )
      .run(
        mode === "ENTRY" ? "IN" : "OUT",
        timestamp,
        timestamp,
        delegate.id,
        mode === "ENTRY" ? "OUT" : "IN",
      );
    if (changed.changes !== 1) {
      const latest = getDelegate(delegate.id);
      if (!latest) return { status: "NOT_FOUND" };
      return mode === "ENTRY"
        ? {
            status: "PASSBACK",
            action: "ENTRY",
            delegate: publicDelegate(latest),
            since: latest.last_hostel_action_at,
          }
        : {
            status: "INVALID_EXIT",
            action: "EXIT",
            delegate: publicDelegate(latest),
          };
    }
    db.prepare(
      `INSERT INTO hostel_logs (delegate_id, action, timestamp, scanned_by_admin_id, notes)
       VALUES (?, ?, ?, ?, '')`,
    ).run(delegate.id, mode, timestamp, adminId);
    db.prepare(
      "INSERT INTO audit_logs (admin_id, action_type, target_info, timestamp) VALUES (?, ?, ?, ?)",
    ).run(
      adminId,
      mode === "ENTRY" ? "HOSTEL_ENTRY" : "HOSTEL_EXIT",
      `${delegate.delegate_code} · Room ${delegate.room_number || "—"}`,
      timestamp,
    );
    return {
      status: "OK" as const,
      action: mode,
      delegate: publicDelegate(delegate),
      timestamp,
    };
  });
  return run();
}

/* ------------------------------------------------------------------ */
/* Lookup                                                              */
/* ------------------------------------------------------------------ */

export function lookupDelegates(query: string, limit = 12) {
  const db = getDb();
  const like = likePattern(query);
  const safeLimit = Math.min(Math.max(Math.floor(Number(limit)) || 12, 1), 50);
  return db
    .prepare(
      `SELECT * FROM delegates
       WHERE full_name LIKE ? ESCAPE '\\' OR delegate_code LIKE ? ESCAPE '\\'
          OR school LIKE ? ESCAPE '\\' OR portfolio LIKE ? ESCAPE '\\'
       ORDER BY ${PERSON_ORDER()} LIMIT ?`,
    )
    .all(like, like, like, like, safeLimit) as Delegate[];
}

