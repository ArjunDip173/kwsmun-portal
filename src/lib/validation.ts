import { z } from "zod";
import {
  ADMIN_ROLES,
  DIETARY_TYPES,
  EB_POSITIONS,
  EVENT_CATEGORIES,
  MEAL_TYPES,
  PACKAGE_TYPES,
  PERSON_TYPES,
  ROLL_CALL_SESSIONS,
  ROLL_CALL_STATUSES,
  SCANNER_TYPES,
  STAFF_ACCESS,
  TEAM_NAMES,
} from "./constants";

const trimmed = z.string().trim();
/** Trimmed text with a ceiling, so a single field cannot swell the database. */
const text = (max: number, label: string) =>
  trimmed.max(max, `${label} must be ${max} characters or fewer.`);
const optionalText = (max: number, label: string) => text(max, label).default("");

export const PASSWORD_MIN = 10;
const password = z
  .string()
  .min(PASSWORD_MIN, `Password must have at least ${PASSWORD_MIN} characters.`)
  .max(200, "Password must be 200 characters or fewer.");
// One plain address. Commas, semicolons and brackets are refused because mail
// libraries read them as a list, which would copy a delegate's PIN elsewhere.
export const EMAIL_PATTERN = /^[^\s@,;:<>()[\]\\"]+@[^\s@.,;:<>()[\]\\"]+(\.[^\s@.,;:<>()[\]\\"]+)+$/;

/** A delegate, Executive Board member, OC member or volunteer. */
export const delegateInputSchema = z.object({
  person_type: z.enum(PERSON_TYPES).default("DELEGATE"),
  staff_access: z.enum(STAFF_ACCESS).default(""),
  full_name: text(120, "Full name").min(2, "Full name is required."),
  // Optional: some scholarship delegates and team members have no address yet.
  // People without one are skipped by "Send all" and get their pass at the desk.
  email: optionalText(200, "Email").refine((value) => value === "" || EMAIL_PATTERN.test(value), {
    message: "Enter a valid email address.",
  }),
  phone: optionalText(60, "Phone"),
  school: optionalText(160, "School"),
  committee: optionalText(160, "Committee"),
  // For the Executive Board this is the position; for OC and volunteers, their job.
  portfolio: optionalText(120, "Portfolio"),
  package_type: z.enum(PACKAGE_TYPES),
  dietary: z.enum(DIETARY_TYPES),
  allergy_medical_notes: optionalText(600, "Allergy and medical notes"),
  bus_route: optionalText(120, "Bus route"),
  hostel_wing: optionalText(80, "Hostel wing"),
  room_number: optionalText(40, "Room number"),
  guardian_contact: optionalText(120, "Guardian contact"),
})
  .transform((value) => {
    const team = TEAM_NAMES[value.person_type];
    // Only OC members and volunteers can hold a staff login.
    return { ...value, committee: team ?? value.committee, staff_access: team ? value.staff_access : ("" as const) };
  })
  .superRefine((value, context) => {
    if (!value.committee) {
      context.addIssue({ code: "custom", path: ["committee"], message: "Choose a committee." });
    }
    if (value.person_type === "EB" && !(EB_POSITIONS as readonly string[]).includes(value.portfolio)) {
      context.addIssue({ code: "custom", path: ["portfolio"], message: "Choose a position: Chair, Vice-Chair or Director." });
    }
  });

export const scheduleEventSchema = z
  .object({
    day_number: z.coerce.number().int().min(1).max(3),
    start_time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time like 09:30."),
    end_time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time like 10:45."),
    title: text(160, "Title").min(2, "Title is required."),
    location: optionalText(120, "Location"),
    category: z.enum(EVENT_CATEGORIES),
    meal_type: z.enum(["NONE", ...MEAL_TYPES]),
  })
  .refine(
    (value) => value.start_time < value.end_time,
    { message: "End time must be after the start time.", path: ["end_time"] },
  )
  .refine(
    (value) =>
      value.category === "MEAL"
        ? value.meal_type !== "NONE"
        : value.meal_type === "NONE",
    {
      message: "Choose a meal type for meal events, and NONE for other events.",
      path: ["meal_type"],
    },
  );

export const committeeSchema = z.object({
  name: text(160, "Committee name")
    .min(2, "Committee name is required.")
    // These two are the names of the teams OC members and volunteers belong to.
    .refine(
      (value) => !Object.values(TEAM_NAMES).some((team) => team.toLowerCase() === value.toLowerCase()),
      "That name is kept for a team. Choose another committee name.",
    ),
  is_active: z.coerce.number().int().min(0).max(1).optional(),
  sort_order: z.coerce.number().int().optional(),
  /** Removes the notice its Executive Board posted. */
  clear_notice: z.boolean().optional(),
});

export const announcementSchema = z.object({
  // z.coerce.boolean() would read the string "false" as true.
  is_active: z.preprocess((value) => value === true || value === 1 || value === "true" || value === "1", z.boolean()),
  message: z.string().max(500, "Keep the notice under 500 characters."),
});

export const adminSchema = z.object({
  username: text(40, "Username")
    .min(3, "Username must have at least 3 characters.")
    .regex(/^[a-zA-Z0-9._-]+$/, "Use letters, numbers, dots, dashes or underscores."),
  full_name: text(100, "Full name").min(2, "Full name is required."),
  password,
  role: z.enum(ADMIN_ROLES),
  scanner_type: z.enum(SCANNER_TYPES).nullable().optional(),
});

export const adminUpdateSchema = z.object({
  username: text(40, "Username")
    .min(3, "Username must have at least 3 characters.")
    .regex(/^[a-zA-Z0-9._-]+$/, "Use letters, numbers, dots, dashes or underscores.")
    .optional(),
  full_name: text(100, "Full name").min(2).optional(),
  password: password.optional().or(z.literal("")),
  role: z.enum(ADMIN_ROLES).optional(),
  scanner_type: z.enum(SCANNER_TYPES).nullable().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(200),
  newPassword: password,
});

export const loginSchema = z.object({
  username: trimmed.min(1).max(100),
  password: z.string().min(1).max(200),
});

export const portalLoginSchema = z.object({
  code: trimmed.min(1).max(40),
  pin: trimmed.min(4).max(32),
});

export const settingsSchema = z.record(z.string().max(60), z.string().max(5000, "That setting is too long."));


export const rollCallSchema = z.object({
  day: z.coerce.number().int().min(1).max(3),
  session: z.coerce.number().int().min(1).max(ROLL_CALL_SESSIONS.length),
  marks: z
    .array(z.object({ delegateId: z.number().int().positive(), status: z.enum(ROLL_CALL_STATUSES) }))
    .min(1)
    .max(300),
});

export const committeeNoticeSchema = z.object({
  notice: text(500, "The notice"),
});
