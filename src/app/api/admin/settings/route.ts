import { requireApiAdmin, logAudit } from "@/lib/auth";
import {
  publicSettings,
  setSettings,
  storeSmtpPassword,
} from "@/lib/settings";
import { EMAIL_PATTERN, settingsSchema } from "@/lib/validation";
import { fail, ok, readJson } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_KEYS = new Set([
  "active_day",
  "portal_url",
  "campus_wifi",
  "conference_notes",
  "smtp_host",
  "smtp_port",
  "smtp_secure",
  "smtp_user",
  "smtp_from_name",
  "smtp_from_email",
  "smtp_clear_password",
  "email_welcome",
  "email_subject",
]);

export async function GET() {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  return ok(
    { settings: publicSettings() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const parsed = settingsSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail("Invalid settings.");
  const input = parsed.data;
  const values: Record<string, string> = {};

  for (const [key, value] of Object.entries(input)) {
    if (key === "smtp_pass" || key === "smtp_clear_password") continue;
    if (!ALLOWED_KEYS.has(key)) continue;
    if (key === "active_day" && !["1", "2", "3"].includes(value)) {
      return fail("Active day must be 1, 2 or 3.");
    }
    if (key === "portal_url" && value && !/^https?:\/\//i.test(value)) {
      return fail("Portal URL must start with http:// or https://");
    }
    if (key === "smtp_port" && value) {
      const port = Number(value);
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        return fail("SMTP port must be a number between 1 and 65535.");
      }
    }
    if (key === "smtp_from_email" && value && !EMAIL_PATTERN.test(value.trim())) {
      return fail("Enter a valid 'from' email address.");
    }
    values[key] = value;
  }

  if (typeof input.smtp_pass === "string" && input.smtp_pass.trim()) {
    storeSmtpPassword(input.smtp_pass.trim());
  }
  if (input.smtp_clear_password === "true") {
    storeSmtpPassword("");
  }

  setSettings(values);
  logAudit(
    auth.session.adminId,
    "SETTINGS_UPDATE",
    Object.keys(values).join(", ") || "SMTP password",
  );
  return ok({ settings: publicSettings() });
}
