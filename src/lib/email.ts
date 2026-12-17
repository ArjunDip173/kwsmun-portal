import nodemailer from "nodemailer";
import { getDb } from "./db";
import { generatePin } from "./crypto";
import { resetDelegatePin, revokeDelegateSessions, storePinHash } from "./pins";
import { getSmtpConfig, getPortalUrl, getSettings } from "./settings";
import { ensureGatePass, gatePassDataUrl, passDownloadName } from "./pass";
import { passPath } from "./paths";
import type { Delegate } from "./types";
import { getDelegate } from "./delegates";
import { escapeMarkup } from "./format";
import {
  DIETARY_LABELS,
  PACKAGE_LABELS,
  PERSON_FIELDS,
  PERSON_LABELS,
  STAFF_ACCESS_LABELS,
  type PersonType,
} from "./constants";
import { prepareStaffPassword, syncStaffAccount, type StaffLogin } from "./staff";

function textToParagraphs(value: string) {
  return value
    .split(/\n{2,}/)
    .map(
      (paragraph) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#3A3F47;">${escapeMarkup(
          paragraph,
        ).replace(/\n/g, "<br />")}</p>`,
    )
    .join("");
}

function summaryRow(label: string, value: string, last = false) {
  return `<tr>
    <td style="padding:13px 0;${last ? "" : "border-bottom:1px solid #ECEDF0;"}font-size:13px;line-height:1.5;color:#6B7280;width:42%;vertical-align:top;">${escapeMarkup(
      label,
    )}</td>
    <td style="padding:13px 0;${last ? "" : "border-bottom:1px solid #ECEDF0;"}font-size:14px;line-height:1.5;color:#061B44;font-weight:600;text-align:right;vertical-align:top;">${escapeMarkup(
      value,
    )}</td>
  </tr>`;
}

const WELCOME: Record<Exclude<PersonType, "DELEGATE">, (person: Delegate) => string> = {
  EB: (person) =>
    `Welcome to KWSMUN 7.0. You are on the Executive Board as ${person.portfolio} of ${person.committee}. Your gate pass and portal login are below. The portal also has your committee list, roll call and a notice board for your delegates.`,
  OC: () =>
    "Welcome to the KWSMUN 7.0 Organising Committee. Your gate pass and portal login are below. Please keep this email safe and carry your gate pass on all three days.",
  VOLUNTEER: () =>
    "Thank you for volunteering at KWSMUN 7.0. Your gate pass and portal login are below. Please keep this email safe and carry your gate pass on all three days.",
};

const BADGES: Record<PersonType, string> = {
  DELEGATE: "OFFICIAL DELEGATE CREDENTIALS",
  EB: "EXECUTIVE BOARD CREDENTIALS",
  OC: "ORGANISING COMMITTEE CREDENTIALS",
  VOLUNTEER: "VOLUNTEER CREDENTIALS",
};

/** The facts listed in the email, in both its HTML and plain-text form. */
function personRows(person: Delegate): Array<[string, string]> {
  const fields = PERSON_FIELDS[person.person_type];
  const room = [person.hostel_wing, person.room_number ? `Room ${person.room_number}` : ""]
    .filter(Boolean)
    .join(", ");
  const rows: Array<[string, string]> = [
    [person.person_type === "DELEGATE" ? "Delegate ID" : "ID", person.delegate_code],
    ["School", person.school || "—"],
    [fields.group, person.committee],
    [fields.role, person.portfolio || "—"],
    [
      "Package",
      person.package_type === "RESIDENTIAL" && room
        ? `Residential — ${room}`
        : PACKAGE_LABELS[person.package_type],
    ],
    ["Dietary Preference", DIETARY_LABELS[person.dietary]],
  ];
  return rows;
}

/** The subject saved in Settings, reworded for people who are not delegates. */
function emailSubject(person: Delegate) {
  const subject = getSettings().email_subject || "KWSMUN 7.0 Gate Pass & Delegate Credentials";
  return person.person_type === "DELEGATE"
    ? subject
    : subject.replace(/delegate/i, PERSON_LABELS[person.person_type]);
}

function credentialBox(label: string, value: string, spacing = 1, size = 20) {
  return `<div style="background:#FFFFFF;border:1px solid #D7E9EA;border-radius:14px;padding:14px 16px;">
                            <div style="font-size:10px;letter-spacing:1.8px;color:#6B7280;font-weight:700;">${label}</div>
                            <div style="margin-top:5px;font-family:'SF Mono',Menlo,Consolas,monospace;font-size:${size}px;font-weight:700;color:#061B44;letter-spacing:${spacing}px;word-break:break-all;">${escapeMarkup(
                              value,
                            )}</div>
                          </div>`;
}

function staffBlock(person: Delegate, portalUrl: string, login?: StaffLogin | null) {
  if (!person.staff_access) return "";
  return `<tr>
            <td style="padding:16px 32px 4px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px solid #061B44;border-radius:20px;background:#F7F8FA;">
                <tr>
                  <td style="padding:20px 22px;">
                    <div style="font-size:11px;letter-spacing:2.5px;color:#061B44;font-weight:700;">YOUR STAFF STATION · ${escapeMarkup(
                      STAFF_ACCESS_LABELS[person.staff_access].toUpperCase(),
                    )}</div>
                    <div style="margin:8px 0 12px;font-size:14px;line-height:1.6;color:#3A3F47;">Sign in at <strong style="word-break:break-all;">${escapeMarkup(
                      portalUrl,
                    )}/login</strong> to do your duty. This is a second login, separate from the portal PIN above.</div>
                    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                      <tr>
                        <td style="width:42%;padding-right:6px;vertical-align:top;">
                          ${credentialBox("USERNAME", login?.username ?? person.delegate_code, 0, 16)}
                        </td>
                        <td style="width:58%;padding-left:6px;vertical-align:top;">
                          ${credentialBox("PASSWORD", login?.password ?? "Issued on send", 0, 16)}
                        </td>
                      </tr>
                    </table>
                    <div style="margin-top:10px;font-size:11px;line-height:1.5;color:#6B7280;">Only for you. Sign out when you hand the device to someone else.</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;
}

export type EmailOptions = {
  passSrc: string;
  /** Staff username and password, for OC members and volunteers who have one. */
  staffLogin?: StaffLogin | null;
  /** Plaintext PIN to print. Omit for previews (a new PIN is issued on send). */
  pin?: string;
  portalUrl?: string;
  welcome?: string;
};

export function buildEmailHtml(delegate: Delegate, options: EmailOptions) {
  const settings = getSettings();
  const portalUrl = (options.portalUrl || getPortalUrl()).replace(/\/$/, "");
  const welcome =
    options.welcome ??
    (delegate.person_type === "DELEGATE"
      ? settings.email_welcome
      : WELCOME[delegate.person_type](delegate));
  const rows = personRows(delegate);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>KWSMUN 7.0 Gate Pass</title>
</head>
<body style="margin:0;padding:0;background:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your KWSMUN 7.0 gate pass and delegate portal credentials are inside.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F5F7;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #E7E8EB;">
          <tr>
            <td style="background:#061B44;padding:0;">
              <div style="height:8px;background:#5CE1E6;line-height:8px;font-size:0;">&nbsp;</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:30px 32px 8px;">
                    <div style="font-size:11px;letter-spacing:4px;color:#5CE1E6;font-weight:700;">KATHMANDU WORLD SCHOOL</div>
                    <div style="font-size:38px;line-height:1.1;color:#FFFFFF;font-weight:800;letter-spacing:-1px;margin-top:8px;">KWSMUN 7.0</div>
                    <div style="font-size:12px;letter-spacing:3px;color:#B9CBE2;font-weight:600;margin-top:6px;">MODEL UNITED NATIONS · DEC 18–20, 2026</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:0 32px 26px;">
                    <div style="display:inline-block;background:#0F3468;border:1px solid #2D5388;border-radius:999px;padding:7px 14px;color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:1.5px;">${BADGES[delegate.person_type]}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 8px;">
              <p style="margin:0 0 6px;font-size:22px;line-height:1.3;font-weight:700;color:#061B44;letter-spacing:-0.4px;">Dear ${escapeMarkup(
                delegate.full_name,
              )},</p>
              <div style="margin-top:12px;">${textToParagraphs(welcome || "")}</div>
            </td>
          </tr>

          <tr>
            <td style="padding:8px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F8FA;border:1px solid #ECEDF0;border-radius:18px;padding:8px 18px;">
                ${rows.map(([label, value], index) => summaryRow(label, value, index === rows.length - 1)).join("")}
              </table>
            </td>
          </tr>

          ${
            delegate.allergy_medical_notes
              ? `<tr><td style="padding:14px 32px 0;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF8E6;border:1px solid #F3DFA6;border-radius:14px;">
                    <tr><td style="padding:14px 16px;font-size:13px;line-height:1.6;color:#7A5A00;"><strong>Medical / dietary note:</strong> ${escapeMarkup(
                      delegate.allergy_medical_notes,
                    )}</td></tr>
                  </table>
                </td></tr>`
              : ""
          }

          <tr>
            <td style="padding:22px 32px 4px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px solid #5CE1E6;border-radius:20px;background:#F2FEFE;">
                <tr>
                  <td style="padding:20px 22px 8px;">
                    <div style="font-size:11px;letter-spacing:2.5px;color:#0A6B72;font-weight:700;">CONFERENCE PORTAL</div>
                    <div style="margin-top:8px;font-size:14px;line-height:1.4;color:#3A3F47;">Open this link on your phone:</div>
                    <div style="margin-top:4px;font-size:18px;line-height:1.4;font-weight:700;color:#061B44;word-break:break-all;">${escapeMarkup(
                      portalUrl,
                    )}</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:6px 22px 20px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                      <tr>
                        <td style="width:50%;padding-right:6px;">
                          ${credentialBox("LOGIN ID", delegate.delegate_code)}
                        </td>
                        <td style="width:50%;padding-left:6px;">
                          ${credentialBox("PIN", options.pin ?? "Issued on send", 2)}
                        </td>
                      </tr>
                    </table>
                    <div style="margin-top:10px;font-size:11px;line-height:1.5;color:#6B7778;">Keep your PIN private. You will use it to unlock your meal vouchers and hostel pass.</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${staffBlock(delegate, portalUrl, options.staffLogin)}

          <tr>
            <td style="padding:26px 32px 6px;" align="center">
              <div style="font-size:11px;letter-spacing:2.5px;color:#6B7280;font-weight:700;margin-bottom:12px;">YOUR GATE PASS</div>
              <img src="${options.passSrc}" alt="KWSMUN 7.0 gate pass for ${escapeMarkup(
                delegate.full_name,
              )}" width="380" style="display:block;width:100%;max-width:380px;height:auto;border-radius:18px;border:1px solid #E7E8EB;" />
              <div style="margin-top:10px;font-size:12px;color:#6B7280;">Also attached as ${escapeMarkup(
                passDownloadName(delegate),
              )}</div>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 32px 4px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F8FA;border-radius:14px;">
                <tr><td style="padding:14px 16px;font-size:12px;line-height:1.7;color:#4B5563;">
                  <strong style="color:#061B44;">Before you arrive</strong><br />
                  Show this pass at the gate, from your phone, on paper, or from the portal. Meal vouchers unlock 30 minutes before each meal. Residential participants must scan in and out of the hostel at the designated desk.
                </td></tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:24px 32px 30px;">
              <div style="height:1px;background:#ECEDF0;margin-bottom:18px;"></div>
              <div style="font-size:12px;line-height:1.7;color:#6B7280;">
                Questions? Write to <a href="mailto:mun@kws.edu.np" style="color:#0A6B72;text-decoration:none;font-weight:600;">mun@kws.edu.np</a>.<br />
                KWSMUN 7.0 Secretariat · Kathmandu World School, Nepal
              </div>
            </td>
          </tr>
        </table>
        <div style="max-width:620px;margin:14px auto 0;font-size:11px;line-height:1.6;color:#9CA3AF;text-align:center;">
          This message contains confidential login details. If you received it in error, please contact the Secretariat.
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function buildEmailPreview(delegateId: number) {
  const delegate = getDelegate(delegateId);
  if (!delegate) throw new Error("Delegate not found.");
  await ensureGatePass(delegate);
  const dataUrl = gatePassDataUrl(delegate);
  return buildEmailHtml(delegate, {
    passSrc: dataUrl || "",
  });
}

/** Says what to do about a failed send, keeping the server's own words. */
function describeMailError(error: unknown): string {
  if (!(error instanceof Error)) {
    return "Unknown SMTP error. Check your settings and try again.";
  }
  const code = (error as { code?: string }).code ?? "";
  const hint =
    code === "EAUTH"
      ? "The mail server refused the sign-in. Check the username and app password."
      : ["ECONNECTION", "ECONNREFUSED", "ETIMEDOUT", "ESOCKET", "EDNS"].includes(code) ||
          /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|timeout/i.test(error.message)
        ? "Could not connect to the mail server. Check the host, port and internet connection."
        : "The email was not sent.";
  return `${hint} (${error.message})`;
}

export async function sendDelegateEmail(delegateId: number): Promise<{
  ok: boolean;
  error?: string;
  sentAt?: string;
}> {
  const delegate = getDelegate(delegateId);
  if (!delegate) return { ok: false, error: "Delegate not found." };
  if (!delegate.email || !delegate.email.includes("@")) {
    return { ok: false, error: "Delegate has no valid email address." };
  }

  const smtp = getSmtpConfig();
  if (!smtp.configured) {
    return {
      ok: false,
      error:
        "SMTP is not configured. Add host, username and app password in Email Dispatch → SMTP Settings, or use the offline fallback.",
    };
  }

  if (/^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(getPortalUrl())) {
    return {
      ok: false,
      error:
        "The Portal URL still points to this computer, so the link in the email would not work. Set Settings → Portal URL to the address delegates use, then send again.",
    };
  }

  try {
    await ensureGatePass(delegate);
    // The PIN is hashed at rest, so every send issues a fresh one. It only
    // replaces the old PIN once the email has actually gone out.
    const pin = generatePin(6);
    // The same goes for a staff password.
    if (delegate.staff_access) syncStaffAccount(delegate);
    const staff = delegate.staff_access ? prepareStaffPassword(delegate.id) : null;
    const html = buildEmailHtml(delegate, { passSrc: "cid:gatepass", pin, staffLogin: staff });

    const transport = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      // Never hand the app password to a server that will not encrypt.
      requireTLS: !smtp.secure && Boolean(smtp.user) && !/^(localhost|127\.|\[?::1)/.test(smtp.host),
      tls: { minVersion: "TLSv1.2" },
      auth: smtp.user
        ? { user: smtp.user, pass: smtp.pass }
        : undefined,
      connectionTimeout: 20_000,
      greetingTimeout: 15_000,
      socketTimeout: 30_000,
    });

    await transport.sendMail({
      from: { name: smtp.fromName, address: smtp.fromEmail },
      to: delegate.email,
      replyTo: smtp.fromEmail,
      subject: `${emailSubject(delegate)} — ${delegate.full_name}`,
      html,
      text: [
        `Dear ${delegate.full_name},`,
        "",
        `KWSMUN 7.0 ${PERSON_LABELS[delegate.person_type].toLowerCase()} credentials`,
        "",
        `Login ID: ${delegate.delegate_code}`,
        `PIN: ${pin}`,
        `Portal: ${getPortalUrl()}`,
        ...(staff
          ? [
              "",
              `Staff login (${STAFF_ACCESS_LABELS[delegate.staff_access]}) at ${getPortalUrl().replace(/\/$/, "")}/login`,
              `Username: ${staff.username}`,
              `Password: ${staff.password}`,
            ]
          : []),
        "",
        ...personRows(delegate).slice(1).map(([label, value]) => `${label}: ${value}`),
        "",
        "Your gate pass is attached.",
        "",
        "KWSMUN 7.0 Secretariat",
      ].join("\n"),
      attachments: [
        {
          filename: passDownloadName(delegate),
          path: passPath(delegate.delegate_code),
          cid: "gatepass",
        },
      ],
    });

    const sentAt = new Date().toISOString();
    storePinHash(getDb(), delegate.id, pin);
    staff?.apply();
    revokeDelegateSessions(getDb(), delegate.id);
    getDb()
      .prepare(
        "UPDATE delegates SET email_sent = 1, email_sent_at = ?, updated_at = ? WHERE id = ?",
      )
      .run(sentAt, sentAt, delegate.id);
    return { ok: true, sentAt };
  } catch (error) {
    console.error("Email send failed:", error);
    return { ok: false, error: describeMailError(error) };
  }
}

export async function buildOfflineEmail(delegateId: number) {
  const delegate = getDelegate(delegateId);
  if (!delegate) throw new Error("Delegate not found.");
  await ensureGatePass(delegate);
  const dataUrl = gatePassDataUrl(delegate) || "";
  // Offline mode: the admin sends this by hand, so issue the new PIN now.
  const pin = resetDelegatePin(getDb(), delegate.id);
  if (delegate.staff_access) syncStaffAccount(delegate);
  const staff = delegate.staff_access ? prepareStaffPassword(delegate.id) : null;
  staff?.apply();
  return {
    html: buildEmailHtml(delegate, { passSrc: dataUrl, pin, staffLogin: staff }),
    pin,
    staffLogin: staff ? { username: staff.username, password: staff.password } : null,
    passDataUrl: dataUrl,
    filename: passDownloadName(delegate),
  };
}
