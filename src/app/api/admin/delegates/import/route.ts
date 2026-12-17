import { parse } from "csv-parse/sync";
import { requireApiAdmin, logAudit } from "@/lib/auth";
import { createDelegate, type DelegateInput } from "@/lib/delegates";
import { getDb } from "@/lib/db";
import { generateGatePass } from "@/lib/pass";
import { delegateInputSchema } from "@/lib/validation";
import { syncStaffAccount } from "@/lib/staff";
import { EB_POSITIONS, STAFF_ACCESS, type PersonType, type StaffAccess } from "@/lib/constants";
import { fail, ok } from "@/lib/api";
import type { Delegate, DietaryType, PackageType } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Each row costs a PIN hash and a rendered pass; this keeps one upload bounded.
const MAX_ROWS = 500;

function normaliseHeader(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^\uFEFF/, "")
    .replace(/[\s-]+/g, "_");
}

function normalisePackage(value: string): PackageType {
  const v = value.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (v === "RESIDENTIAL" || v === "HOSTEL" || v === "R") return "RESIDENTIAL";
  return "NON_RESIDENTIAL";
}

function normaliseDietary(value: string): DietaryType {
  const v = value.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (v === "VEG" || v === "VEGETARIAN") return "VEG";
  if (v === "NON_VEG" || v === "NONVEG" || v === "NON_VEGETARIAN") {
    return "NON_VEG";
  }
  return "OTHER";
}

/** "Chair", "vice chair" and so on, written the way the form saves them. */
function normalisePosition(value: string): string {
  const key = value.toLowerCase().replace(/[^a-z]/g, "");
  if (key === "chairperson") return "Chair";
  if (key === "vicechairperson") return "Vice-Chair";
  return EB_POSITIONS.find((position) => position.toLowerCase().replace(/[^a-z]/g, "") === key) ?? value;
}

/** Null means the file says something we do not recognise. */
function normaliseType(value: string): PersonType | null {
  const key = value.toLowerCase().replace(/[^a-z]/g, "");
  if (!key || key === "delegate") return "DELEGATE";
  if (["eb", "executiveboard", "chair", "chairperson", "vicechair", "director"].includes(key)) return "EB";
  if (["oc", "organisingcommittee", "organizingcommittee"].includes(key)) return "OC";
  if (key === "volunteer" || key === "volunteers") return "VOLUNTEER";
  return null;
}

function normaliseStaffAccess(value: string): StaffAccess | null {
  const key = value.trim().toUpperCase();
  const alias: Record<string, StaffAccess> = { MEAL: "CATERING", MEALS: "CATERING", NONE: "" };
  const access = alias[key] ?? key;
  return (STAFF_ACCESS as readonly string[]).includes(access) ? (access as StaffAccess) : null;
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return fail("Upload a CSV file.");
  }
  const file = formData.get("file");
  if (!(file instanceof File)) return fail("Choose a .csv file to import.");
  if (file.size > 8 * 1024 * 1024) return fail("CSV is too large (max 8 MB).");
  const text = await file.text();

  let rows: string[][];
  try {
    rows = parse(text, {
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
      bom: true,
    }) as string[][];
  } catch (error) {
    return fail(
      error instanceof Error ? `Could not read CSV: ${error.message}` : "Could not read CSV.",
    );
  }

  if (!rows.length) return fail("The CSV file is empty.");
  if (rows.length > MAX_ROWS + 1) {
    return fail(`That file has more than ${MAX_ROWS} rows. Split it into smaller files.`);
  }
  const headers = rows[0].map(normaliseHeader);
  const required = ["full_name", "email", "package_type"];
  const missing = required.filter((header) => !headers.includes(header));
  if (missing.length) {
    return fail(`Missing required CSV columns: ${missing.join(", ")}.`);
  }

  const created: Delegate[] = [];
  const failed: Array<{ row: number; name: string; error: string }> = [];

  for (let index = 1; index < rows.length; index += 1) {
    const raw = rows[index];
    if (!raw.some((cell) => cell && cell.trim())) continue;
    // Saving a row is blocking work; let everyone else's requests through.
    await new Promise((resolve) => setImmediate(resolve));
    const record: Record<string, string> = {};
    headers.forEach((header, columnIndex) => {
      record[header] = (raw[columnIndex] ?? "").trim();
    });

    const typeText = record.type || record.person_type || record.role || "";
    const personType = normaliseType(typeText);
    const staffAccess = normaliseStaffAccess(record.staff_access || "");
    let problem = "";
    if (!personType) problem = `Unknown type "${typeText}". Use Delegate, EB, OC or Volunteer.`;
    else if (staffAccess === null) problem = "Staff access must be blank, GATE, CATERING, HOSTEL or SECRETARIAT.";
    else if (staffAccess && auth.session.role !== "MASTER_ADMIN") problem = "Only a Master Admin can give staff logins.";
    if (problem) {
      failed.push({ row: index + 1, name: record.full_name || "(blank)", error: problem });
      continue;
    }
    const position = record.position || record.portfolio || "";

    const candidate = {
      person_type: personType,
      staff_access: staffAccess,
      full_name: record.full_name || "",
      email: record.email || "",
      phone: record.phone || "",
      school: record.school || "",
      committee: record.committee || "",
      // "Chair" in the type column is also the position.
      portfolio:
        personType === "EB"
          ? normalisePosition(position || typeText)
          : record.portfolio || record.position || "",
      package_type: normalisePackage(record.package_type || ""),
      dietary: normaliseDietary(record.dietary || "VEG"),
      allergy_medical_notes:
        record.allergy_medical_notes || record.medical_notes || record.allergy || "",
      bus_route: record.bus_route || "",
      hostel_wing: record.hostel_wing || "",
      room_number: record.room_number || record.room || "",
      guardian_contact: record.guardian_contact || "",
    };

    const parsed = delegateInputSchema.safeParse(candidate);
    if (!parsed.success) {
      failed.push({
        row: index + 1,
        name: record.full_name || "(blank)",
        error: parsed.error.issues[0]?.message || "Invalid row.",
      });
      continue;
    }

    // Skip rows already registered (same email + name) so re-uploading a CSV
    // does not create duplicate delegates.
    const duplicate = getDb()
      .prepare(
        "SELECT delegate_code FROM delegates WHERE lower(email) = lower(?) AND lower(full_name) = lower(?)",
      )
      .get(parsed.data.email, parsed.data.full_name) as
      | { delegate_code: string }
      | undefined;
    if (duplicate) {
      failed.push({
        row: index + 1,
        name: record.full_name || "(blank)",
        error: `Already registered as ${duplicate.delegate_code}.`,
      });
      continue;
    }

    try {
      const person = createDelegate(parsed.data as DelegateInput);
      // Their password arrives with the credentials email.
      syncStaffAccount(person);
      created.push(person);
    } catch (error) {
      failed.push({
        row: index + 1,
        name: record.full_name || "(blank)",
        error:
          error instanceof Error ? error.message : "Could not insert this row.",
      });
    }
  }

  // Render passes in small parallel batches.
  for (let index = 0; index < created.length; index += 5) {
    const batch = created.slice(index, index + 5);
    await Promise.allSettled(batch.map((delegate) => generateGatePass(delegate, true)));
  }

  logAudit(
    auth.session.adminId,
    "DELEGATES_CSV_IMPORT",
    `${created.length} created · ${failed.length} skipped`,
  );

  return ok({
    ok: true,
    created: created.length,
    failed,
    delegates: created,
  });
}
