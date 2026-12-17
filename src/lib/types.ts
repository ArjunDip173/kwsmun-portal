import type {
  AdminRole,
  DietaryType,
  EventCategory,
  MealType,
  PackageType,
  PersonType,
  ScannerType,
  StaffAccess,
} from "./constants";

export type {
  AdminRole,
  DietaryType,
  EventCategory,
  MealType,
  PackageType,
  ScannerType,
} from "./constants";

export type Admin = {
  id: number;
  username: string;
  password_hash: string;
  full_name: string;
  role: AdminRole;
  scanner_type: ScannerType | null;
  session_version?: number;
  /** Set when this login belongs to an OC member or volunteer. */
  person_id?: number | null;
  created_at: string;
};

export type PublicAdmin = Omit<Admin, "password_hash" | "session_version">;

export type Delegate = {
  id: number;
  delegate_code: string;
  full_name: string;
  email: string;
  phone: string;
  school: string;
  committee: string;
  portfolio: string;
  package_type: PackageType;
  dietary: DietaryType;
  allergy_medical_notes: string;
  bus_route: string;
  hostel_wing: string;
  room_number: string;
  guardian_contact: string;
  hostel_status: "OUT" | "IN";
  last_hostel_action_at: string | null;
  payment_status?: "UNPAID" | "PARTIAL" | "PAID";
  payment_note?: string;
  login_pin: string;
  gate_qr_token: string;
  email_sent: number;
  email_sent_at: string | null;
  person_type: PersonType;
  /** Which staff login this OC member or volunteer has ('' for none). */
  staff_access: StaffAccess;
  created_at: string;
  updated_at: string;
};

export type ScheduleEvent = {
  id: number;
  day_number: number;
  date_label: string;
  start_time: string;
  end_time: string;
  title: string;
  location: string;
  category: EventCategory;
  meal_type: MealType | "NONE";
  created_at: string;
};

export type GateAttendance = {
  id: number;
  delegate_id: number;
  day_number: number;
  checked_in_at: string;
  verified_by_admin_id: number | null;
  method: "QR_SCAN" | "MANUAL";
};

export type MealVoucher = {
  id: number;
  delegate_id: number;
  day_number: number;
  meal_type: MealType;
  qr_token: string;
  status: "LOCKED" | "AVAILABLE" | "REDEEMED";
  redeemed_at: string | null;
  scanned_by_admin_id: number | null;
};

export type Announcement = {
  id: number;
  is_active: number;
  message: string;
  updated_at: string;
  updated_by: string;
};

export type Committee = {
  id: number;
  name: string;
  sort_order: number;
  is_active: number;
  notice: string;
  notice_by: string;
  notice_at: string | null;
  created_at: string;
};

export type Resource = {
  id: number;
  title: string;
  description: string;
  category: string;
  file_name: string;
  stored_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_at: string;
  uploaded_by: string;
};

export type AttendanceWithDelegate = GateAttendance & {
  full_name: string;
  delegate_code: string;
  school: string;
  committee: string;
  package_type: PackageType;
  dietary: DietaryType;
  person_type: PersonType;
  portfolio: string;
};

export type MealWithDelegate = MealVoucher & {
  full_name: string;
  delegate_code: string;
  school: string;
  committee: string;
  package_type: PackageType;
  dietary: DietaryType;
  allergy_medical_notes: string;
};
