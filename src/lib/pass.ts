import QRCode from "qrcode";
import sharp from "sharp";
import fs from "node:fs";
import type { Delegate } from "./types";
import { passPath } from "./paths";
import { escapeMarkup } from "./format";
import {
  PACKAGE_LABELS,
  DIETARY_LABELS,
  PERSON_FIELDS,
  PERSON_LABELS,
  PERSON_SHORT,
  type PersonType,
} from "./constants";

function wrapText(value: string, maxChars: number, maxLines = 2): string[] {
  // A single very long word would run off the pass, so break it into pieces.
  const words = value
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word) => word.match(new RegExp(`.{1,${maxChars}}`, "gu")) ?? []);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
    if (lines.length === maxLines) break;
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, maxChars - 1)}…`;
  }
  return lines.length ? lines : [""];
}

function pill(
  x: number,
  y: number,
  text: string,
  fill: string,
  color: string,
  minWidth = 0,
) {
  const width = Math.max(minWidth, text.length * 8.6 + 34);
  return `
    <rect x="${x}" y="${y}" width="${width}" height="38" rx="19" fill="${fill}" />
    <text x="${x + width / 2}" y="${y + 25}" text-anchor="middle"
      font-family="Helvetica, Arial, sans-serif" font-size="14" font-weight="700"
      letter-spacing="1.2" fill="${color}">${escapeMarkup(text.toUpperCase())}</text>
  `;
}

/** The stripe colour tells the gate who is walking in. */
const ACCENTS: Record<PersonType, string> = {
  DELEGATE: "#5CE1E6",
  EB: "#F5B942",
  OC: "#B79CFF",
  VOLUNTEER: "#4ADE9F",
};

/** A large tag beside the name for everyone who is not a delegate. */
function roleBadge(person: Delegate) {
  if (person.person_type === "DELEGATE") return "";
  const text = person.person_type === "EB" ? person.portfolio : PERSON_SHORT[person.person_type];
  const width = Math.max(90, text.length * 8.6 + 34);
  return pill(716 - width, 250, text, ACCENTS[person.person_type], "#061B44", width);
}

export function passSvg(delegate: Delegate, qrDataUrl: string): string {
  const fields = PERSON_FIELDS[delegate.person_type];
  const nameLines = wrapText(delegate.full_name, 27, 2);
  const committeeLines = wrapText(delegate.committee, 52, 2);
  const portfolioLines = wrapText(delegate.portfolio || "—", 52, 1);

  const packageText =
    delegate.package_type === "RESIDENTIAL" && delegate.room_number
      ? `RESIDENTIAL · ROOM ${delegate.room_number.slice(0, 14)}`
      : PACKAGE_LABELS[delegate.package_type].toUpperCase();
  const dietaryText = DIETARY_LABELS[delegate.dietary].toUpperCase();

  const nameSvg = nameLines
    .map(
      (line, index) =>
        `<text x="84" y="${336 + index * 46}" font-family="Helvetica, Arial, sans-serif"
          font-size="40" font-weight="700" fill="#061B44">${escapeMarkup(line)}</text>`,
    )
    .join("");

  const committeeSvg = committeeLines
    .map(
      (line, index) =>
        `<text x="84" y="${552 + index * 26}" font-family="Helvetica, Arial, sans-serif"
          font-size="19" font-weight="600" fill="#111318">${escapeMarkup(line)}</text>`,
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="1200" viewBox="0 0 800 1200" xmlns="http://www.w3.org/2000/svg"
  xmlns:xlink="http://www.w3.org/1999/xlink">
  <rect width="800" height="1200" fill="#061B44" />
  <rect width="800" height="12" fill="${ACCENTS[delegate.person_type]}" />

  <circle cx="760" cy="60" r="130" fill="none" stroke="#5CE1E6" stroke-opacity="0.10" stroke-width="1.5" />
  <circle cx="760" cy="60" r="190" fill="none" stroke="#5CE1E6" stroke-opacity="0.07" stroke-width="1.5" />
  <circle cx="760" cy="60" r="250" fill="none" stroke="#5CE1E6" stroke-opacity="0.05" stroke-width="1.5" />
  <circle cx="30" cy="1160" r="170" fill="none" stroke="#5CE1E6" stroke-opacity="0.07" stroke-width="1.5" />

  <text x="56" y="70" font-family="Helvetica, Arial, sans-serif" font-size="15" font-weight="600"
    letter-spacing="4" fill="#5CE1E6">KATHMANDU WORLD SCHOOL</text>
  <text x="56" y="150" font-family="Helvetica, Arial, sans-serif" font-size="62" font-weight="800"
    fill="#FFFFFF">KWSMUN <tspan fill="#5CE1E6">7.0</tspan></text>
  <text x="56" y="184" font-family="Helvetica, Arial, sans-serif" font-size="14" font-weight="600"
    letter-spacing="3.4" fill="#B9CBE2">MODEL UNITED NATIONS · OFFICIAL GATE PASS</text>

  <rect x="44" y="222" width="712" height="834" rx="36" fill="#FFFFFF" />

  <text x="84" y="278" font-family="Helvetica, Arial, sans-serif" font-size="12" font-weight="700"
    letter-spacing="3.2" fill="#8A8F98">${PERSON_LABELS[delegate.person_type].toUpperCase()}</text>
  ${roleBadge(delegate)}
  ${nameSvg}
  <rect x="80" y="420" width="${Math.max(150, delegate.delegate_code.length * 12 + 30)}" height="34" rx="17" fill="#ECFEFE" />
  <text x="96" y="443" font-family="Courier, monospace" font-size="17" font-weight="700"
    letter-spacing="1.6" fill="#0A6B72">${escapeMarkup(delegate.delegate_code)}</text>

  <line x1="84" y1="478" x2="716" y2="478" stroke="#ECEDF0" stroke-width="1.5" />

  <text x="84" y="514" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700"
    letter-spacing="2.6" fill="#8A8F98">${fields.group.toUpperCase()}</text>
  ${committeeSvg}

  <text x="84" y="622" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700"
    letter-spacing="2.6" fill="#8A8F98">${fields.role.toUpperCase()}</text>
  ${portfolioLines
    .map(
      (line) =>
        `<text x="84" y="652" font-family="Helvetica, Arial, sans-serif" font-size="21"
          font-weight="600" fill="#111318">${escapeMarkup(line)}</text>`,
    )
    .join("")}

  ${pill(84, 686, packageText, delegate.package_type === "RESIDENTIAL" ? "#10B981" : "#0A2351", "#FFFFFF")}
  ${pill(84 + Math.max(0, packageText.length * 8.6 + 46), 686, dietaryText, "#F5F0E6", "#061B44")}

  <rect x="250" y="740" width="300" height="300" rx="18" fill="#FFFFFF" stroke="#ECEDF0" stroke-width="2" />
  <image x="266" y="756" width="268" height="268" xlink:href="${qrDataUrl}" href="${qrDataUrl}" />

  <text x="400" y="1068" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11"
    font-weight="700" letter-spacing="2.4" fill="#8A8F98">SCAN AT THE GATE · VALID FOR ALL 3 DAYS</text>

  <text x="400" y="1110" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="18"
    font-weight="700" fill="#FFFFFF">DECEMBER 18–20, 2026</text>
  <text x="400" y="1138" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="13"
    fill="#B9CBE2">KATHMANDU WORLD SCHOOL · MUN@KWS.EDU.NP</text>
  <text x="400" y="1168" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="10"
    letter-spacing="1" fill="#7F96B4">NON-TRANSFERABLE · IF FOUND, PLEASE RETURN TO THE SECRETARIAT DESK</text>
</svg>`;
}

export async function generateGatePass(
  delegate: Delegate,
  force = true,
): Promise<string> {
  const target = passPath(delegate.delegate_code);
  if (!force && fs.existsSync(target)) return target;

  const qrDataUrl = await QRCode.toDataURL(delegate.gate_qr_token, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 600,
    color: { dark: "#061B44", light: "#FFFFFF" },
  });

  const svg = passSvg(delegate, qrDataUrl);
  await sharp(Buffer.from(svg), { density: 144 })
    .resize(800, 1200)
    .png({ compressionLevel: 9 })
    .toFile(target);
  return target;
}

export async function ensureGatePass(delegate: Delegate): Promise<string> {
  const target = passPath(delegate.delegate_code);
  if (fs.existsSync(target)) return target;
  return generateGatePass(delegate, true);
}

export function gatePassDataUrl(delegate: Delegate): string | null {
  try {
    const target = passPath(delegate.delegate_code);
    if (!fs.existsSync(target)) return null;
    const buffer = fs.readFileSync(target);
    return `data:image/png;base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

export function passDownloadName(delegate: Delegate) {
  return `${delegate.delegate_code}-GatePass.png`;
}
