export const APP_NAME = "KWSMUN 7.0";
export const APP_LONG_NAME =
  "Kathmandu World School Model United Nations 7.0";

// Staff and portal sign-ins are kept apart, so a volunteer who signs into a
// scanner on their own phone does not lose their pass and meal vouchers.
export const SESSION_COOKIE = "kwsmun_session";
export const PORTAL_COOKIE = "kwsmun_portal";
export const cookieFor = (type: "admin" | "delegate") => (type === "delegate" ? PORTAL_COOKIE : SESSION_COOKIE);
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // delegates
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // staff: one working day
export const CONFERENCE_TIME_ZONE = "Asia/Kathmandu";

export const CONFERENCE_DAYS = [
  { day: 1, date: "2026-12-18", label: "Dec 18", weekday: "Friday" },
  { day: 2, date: "2026-12-19", label: "Dec 19", weekday: "Saturday" },
  { day: 3, date: "2026-12-20", label: "Dec 20", weekday: "Sunday" },
] as const;

export const ADMIN_ROLES = [
  "MASTER_ADMIN",
  "SECRETARIAT_ADMIN",
  "SCANNER_ADMIN",
] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const SCANNER_TYPES = ["GATE", "CATERING", "HOSTEL"] as const;
export type ScannerType = (typeof SCANNER_TYPES)[number];

export const PAYMENT_STATUSES = ["UNPAID", "PARTIAL", "PAID"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Unpaid",
  PARTIAL: "Partial / pending",
  PAID: "Paid",
};

export const PACKAGE_TYPES = ["RESIDENTIAL", "NON_RESIDENTIAL"] as const;
export type PackageType = (typeof PACKAGE_TYPES)[number];

export const DIETARY_TYPES = ["VEG", "NON_VEG", "OTHER"] as const;
export type DietaryType = (typeof DIETARY_TYPES)[number];

export const MEAL_TYPES = ["BREAKFAST", "LUNCH", "DINNER"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const EVENT_CATEGORIES = [
  "COMMITTEE",
  "MEAL",
  "SOCIAL",
  "CEREMONY",
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const DEFAULT_COMMITTEES = [
  "United Nations Disarmament and International Security Committee (DISEC)",
  "United Nations Entity for Gender Equality and the Empowerment of Women (UNW)",
  "United Nations Environment Programme (UNEP)",
  "United Nations Security Council (UNSC)",
  "Social, Humanitarian and Cultural Committee (SOCHUM)",
  "United Nations Human Rights Council (UNHRC)",
  "United Nations Children's Fund (UNICEF)",
  "International Press Corps (IP)",
] as const;

export const ROLE_LABELS: Record<AdminRole, string> = {
  MASTER_ADMIN: "Master Admin",
  SECRETARIAT_ADMIN: "Secretariat",
  SCANNER_ADMIN: "Scanner",
};

export const MEAL_LABELS: Record<MealType, string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  DINNER: "Dinner",
};

export const DIETARY_LABELS: Record<DietaryType, string> = {
  VEG: "Vegetarian",
  NON_VEG: "Non-Vegetarian",
  OTHER: "Other / Special",
};

export const PACKAGE_LABELS: Record<PackageType, string> = {
  RESIDENTIAL: "Residential",
  NON_RESIDENTIAL: "Non-Residential",
};

/* People who attend. Staff console accounts (above) are separate: an OC member
 * or volunteer can be given one that is linked to their record. */
export const PERSON_TYPES = ["DELEGATE", "EB", "OC", "VOLUNTEER"] as const;
export type PersonType = (typeof PERSON_TYPES)[number];
export const PERSON_LABELS: Record<PersonType, string> = {
  DELEGATE: "Delegate",
  EB: "Executive Board",
  OC: "Organising Committee",
  VOLUNTEER: "Volunteer",
};
/** Short form for badges and filter tabs. */
export const PERSON_SHORT: Record<PersonType, string> = {
  DELEGATE: "Delegate",
  EB: "EB",
  OC: "OC",
  VOLUNTEER: "Volunteer",
};
export const CODE_PREFIXES: Record<PersonType, string> = {
  DELEGATE: "KWSM7-",
  EB: "KWSM7-EB-",
  OC: "KWSM7-OC-",
  VOLUNTEER: "KWSM7-V-",
};
export const EB_POSITIONS = ["Chair", "Vice-Chair", "Director"] as const;
/** What the committee and portfolio columns are called for each kind of person. */
export const PERSON_FIELDS: Record<PersonType, { group: string; role: string }> = {
  DELEGATE: { group: "Committee", role: "Portfolio" },
  EB: { group: "Committee", role: "Position" },
  OC: { group: "Team", role: "Role" },
  VOLUNTEER: { group: "Team", role: "Role" },
};
/** OC members and volunteers have a team instead of a committee. */
export const TEAM_NAMES: Partial<Record<PersonType, string>> = {
  OC: "Organising Committee",
  VOLUNTEER: "Volunteers",
};
export const STAFF_ACCESS = ["", "GATE", "CATERING", "HOSTEL", "SECRETARIAT"] as const;
export type StaffAccess = (typeof STAFF_ACCESS)[number];
export const STAFF_ACCESS_LABELS: Record<StaffAccess, string> = {
  "": "No staff login",
  GATE: "Gate scanner",
  CATERING: "Meal scanner",
  HOSTEL: "Hostel scanner",
  SECRETARIAT: "Secretariat console",
};
export const ROLL_CALL_STATUSES = ["PRESENT", "PRESENT_VOTING", "ABSENT"] as const;
export type RollCallStatus = (typeof ROLL_CALL_STATUSES)[number];
export const ROLL_CALL_LABELS: Record<RollCallStatus, string> = {
  PRESENT: "Present",
  PRESENT_VOTING: "Present & voting",
  ABSENT: "Absent",
};
export const ROLL_CALL_SESSIONS = [1, 2, 3, 4, 5, 6] as const;
