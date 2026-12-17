export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 8000;

CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('MASTER_ADMIN', 'SECRETARIAT_ADMIN', 'SCANNER_ADMIN')),
  scanner_type TEXT CHECK (scanner_type IN ('GATE', 'CATERING', 'HOSTEL')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS committees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  notice TEXT NOT NULL DEFAULT '',
  notice_by TEXT NOT NULL DEFAULT '',
  notice_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS delegates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  delegate_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  school TEXT NOT NULL DEFAULT '',
  committee TEXT NOT NULL,
  portfolio TEXT NOT NULL DEFAULT '',
  package_type TEXT NOT NULL CHECK (package_type IN ('RESIDENTIAL', 'NON_RESIDENTIAL')),
  dietary TEXT NOT NULL DEFAULT 'VEG' CHECK (dietary IN ('VEG', 'NON_VEG', 'OTHER')),
  allergy_medical_notes TEXT NOT NULL DEFAULT '',
  bus_route TEXT NOT NULL DEFAULT '',
  hostel_wing TEXT NOT NULL DEFAULT '',
  room_number TEXT NOT NULL DEFAULT '',
  guardian_contact TEXT NOT NULL DEFAULT '',
  hostel_status TEXT NOT NULL DEFAULT 'OUT' CHECK (hostel_status IN ('OUT', 'IN')),
  last_hostel_action_at TEXT,
  login_pin TEXT NOT NULL,
  gate_qr_token TEXT NOT NULL UNIQUE,
  email_sent INTEGER NOT NULL DEFAULT 0,
  person_type TEXT NOT NULL DEFAULT 'DELEGATE',
  staff_access TEXT NOT NULL DEFAULT '',
  email_sent_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_delegates_committee ON delegates(committee);
CREATE INDEX IF NOT EXISTS idx_delegates_name ON delegates(full_name);
CREATE INDEX IF NOT EXISTS idx_delegates_code ON delegates(delegate_code);

CREATE TABLE IF NOT EXISTS schedule_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day_number INTEGER NOT NULL CHECK (day_number IN (1, 2, 3)),
  date_label TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  title TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('COMMITTEE', 'MEAL', 'SOCIAL', 'CEREMONY')),
  meal_type TEXT NOT NULL DEFAULT 'NONE' CHECK (meal_type IN ('NONE', 'BREAKFAST', 'LUNCH', 'DINNER')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_schedule_day ON schedule_events(day_number, start_time);

CREATE TABLE IF NOT EXISTS gate_attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  delegate_id INTEGER NOT NULL REFERENCES delegates(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number IN (1, 2, 3)),
  checked_in_at TEXT NOT NULL DEFAULT (datetime('now')),
  verified_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
  method TEXT NOT NULL DEFAULT 'QR_SCAN' CHECK (method IN ('QR_SCAN', 'MANUAL')),
  UNIQUE (delegate_id, day_number)
);

CREATE TABLE IF NOT EXISTS meal_vouchers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  delegate_id INTEGER NOT NULL REFERENCES delegates(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number IN (1, 2, 3)),
  meal_type TEXT NOT NULL CHECK (meal_type IN ('BREAKFAST', 'LUNCH', 'DINNER')),
  qr_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'LOCKED' CHECK (status IN ('LOCKED', 'AVAILABLE', 'REDEEMED')),
  redeemed_at TEXT,
  scanned_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
  UNIQUE (delegate_id, day_number, meal_type)
);

CREATE INDEX IF NOT EXISTS idx_meal_day ON meal_vouchers(day_number, meal_type);

CREATE TABLE IF NOT EXISTS hostel_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  delegate_id INTEGER NOT NULL REFERENCES delegates(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('ENTRY', 'EXIT')),
  timestamp TEXT NOT NULL DEFAULT (datetime('now')),
  scanned_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  is_active INTEGER NOT NULL DEFAULT 0,
  message TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS delegate_credentials (
  delegate_id INTEGER PRIMARY KEY REFERENCES delegates(id) ON DELETE CASCADE,
  pin_hash TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Committee roll call taken by the Executive Board, one row per delegate per session.
CREATE TABLE IF NOT EXISTS committee_rollcall (
  delegate_id INTEGER NOT NULL REFERENCES delegates(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number IN (1, 2, 3)),
  session_no INTEGER NOT NULL CHECK (session_no BETWEEN 1 AND 6),
  status TEXT NOT NULL CHECK (status IN ('PRESENT', 'PRESENT_VOTING', 'ABSENT')),
  marked_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (delegate_id, day_number, session_no)
);

CREATE TABLE IF NOT EXISTS deleted_delegates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  delegate_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  deleted_at TEXT NOT NULL,
  deleted_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
  restored_at TEXT
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  target_info TEXT NOT NULL DEFAULT '',
  timestamp TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_logs(timestamp);

-- Sessions that were signed out on purpose. A copied cookie stops working at once
-- instead of living on until it expires. Rows are dropped once the cookie would have expired.
CREATE TABLE IF NOT EXISTS revoked_sessions (
  jti TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS resources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'GENERAL',
  file_name TEXT NOT NULL,
  stored_name TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
  uploaded_by TEXT NOT NULL DEFAULT ''
);
`;

export const DEFAULT_SETTINGS: Record<string, string> = {
  active_day: "1",
  portal_url: process.env.PORTAL_URL || "http://localhost:3000",
  campus_wifi: "",
  conference_notes:
    "Arrival, registration and breakfast: 8:00 AM on Day 1, 8:30 AM on Days 2 and 3. Dress code: Day 1 Cultural Attire, Day 2 Semi-Formal, Day 3 Formal. Carry your gate pass at all times. Queries: mun@kws.edu.np.",
  smtp_host: process.env.SMTP_HOST || "",
  smtp_port: process.env.SMTP_PORT || "587",
  smtp_secure: "false",
  smtp_user: process.env.SMTP_USER || "",
  smtp_pass: "",
  smtp_from_name: process.env.SMTP_FROM_NAME || "KWSMUN 7.0 Secretariat",
  smtp_from_email: process.env.SMTP_FROM_EMAIL || "mun@kws.edu.np",
  email_welcome:
    "Welcome to KWSMUN 7.0. Your official gate pass, portal credentials and conference details are below. Please keep this email safe and carry your gate pass on all three days.",
  email_subject: "KWSMUN 7.0 Gate Pass & Delegate Credentials",
};
