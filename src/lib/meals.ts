import { getDb } from "./db";
import {
  kathmanduNow,
  mealWindow,
} from "./time";
import type { MealType } from "./constants";
import type { MealWithDelegate, ScheduleEvent } from "./types";

export function mealEvent(day: number, mealType: MealType) {
  const rows = getDb()
    .prepare(
      `SELECT * FROM schedule_events
       WHERE day_number = ? AND category = 'MEAL' AND meal_type = ?
       ORDER BY start_time ASC`,
    )
    .all(day, mealType) as ScheduleEvent[];
  if (rows.length === 0) return undefined;
  if (rows.length === 1) return rows[0];
  const latestEnd = rows.reduce(
    (max, item) => (item.end_time > max ? item.end_time : max),
    rows[0].end_time,
  );
  return { ...rows[0], end_time: latestEnd };
}

export function mealsForDay(day: number) {
  const db = getDb();
  return db
    .prepare(
      `SELECT mv.*, d.full_name, d.delegate_code, d.school, d.committee,
        d.package_type, d.dietary, d.allergy_medical_notes
       FROM meal_vouchers mv
       JOIN delegates d ON d.id = mv.delegate_id
       WHERE mv.day_number = ?
       ORDER BY mv.meal_type ASC, d.delegate_code ASC`,
    )
    .all(day) as MealWithDelegate[];
}

export function mealStats(day: number) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT mv.meal_type,
        COUNT(*) AS total,
        SUM(CASE WHEN mv.status = 'REDEEMED' THEN 1 ELSE 0 END) AS claimed,
        SUM(CASE WHEN d.dietary = 'VEG' THEN 1 ELSE 0 END) AS veg,
        SUM(CASE WHEN d.dietary = 'NON_VEG' THEN 1 ELSE 0 END) AS non_veg,
        SUM(CASE WHEN d.dietary = 'OTHER' THEN 1 ELSE 0 END) AS other
       FROM meal_vouchers mv
       JOIN delegates d ON d.id = mv.delegate_id
       WHERE mv.day_number = ?
       GROUP BY mv.meal_type`,
    )
    .all(day) as Array<{
    meal_type: MealType;
    total: number;
    claimed: number;
    veg: number;
    non_veg: number;
    other: number;
  }>;

  const result: Record<
    MealType,
    {
      total: number;
      claimed: number;
      remaining: number;
      veg: number;
      nonVeg: number;
      other: number;
      event: ScheduleEvent | undefined;
      open: boolean;
      unlock: number;
      end: number;
    }
  > = {
    BREAKFAST: {
      total: 0,
      claimed: 0,
      remaining: 0,
      veg: 0,
      nonVeg: 0,
      other: 0,
      event: undefined,
      open: false,
      unlock: 0,
      end: 0,
    },
    LUNCH: {
      total: 0,
      claimed: 0,
      remaining: 0,
      veg: 0,
      nonVeg: 0,
      other: 0,
      event: undefined,
      open: false,
      unlock: 0,
      end: 0,
    },
    DINNER: {
      total: 0,
      claimed: 0,
      remaining: 0,
      veg: 0,
      nonVeg: 0,
      other: 0,
      event: undefined,
      open: false,
      unlock: 0,
      end: 0,
    },
  };

  for (const row of rows) {
    const event = mealEvent(day, row.meal_type);
    const window = event ? mealWindow(event) : { unlock: 0, end: 0 };
    result[row.meal_type] = {
      total: row.total,
      claimed: row.claimed,
      remaining: Math.max(0, row.total - row.claimed),
      veg: row.veg,
      nonVeg: row.non_veg,
      other: row.other,
      event,
      open: event
        ? kathmanduNow().minutes >= window.unlock &&
          kathmanduNow().minutes <= window.end
        : false,
      unlock: window.unlock,
      end: window.end,
    };
  }
  return result;
}

