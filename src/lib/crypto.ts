import crypto from "node:crypto";
import type { SessionPayload } from "./session";
import { sessionSecret } from "./session";

/* ------------------------------------------------------------------ */
/* Passwords                                                           */
/* ------------------------------------------------------------------ */

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

/** scrypt on a worker thread: a hall full of people signing in must not stall everyone else. */
export function scryptAsync(secret: string, salt: string, length: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(secret, salt, length, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

function storedParts(stored: string): { salt: string; expected: Buffer } | null {
  const [scheme, salt, hash] = stored.split("$");
  return scheme === "scrypt" && salt && hash ? { salt, expected: Buffer.from(hash, "hex") } : null;
}

const sameBytes = (a: Buffer, b: Buffer) => a.length === b.length && crypto.timingSafeEqual(a, b);

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = storedParts(stored);
  if (!parts) return false;
  return sameBytes(parts.expected, await scryptAsync(password, parts.salt, 64));
}

/** Blocks while it works: only for the cached default-password check. */
export function verifyPasswordSync(password: string, stored: string): boolean {
  const parts = storedParts(stored);
  return parts ? sameBytes(parts.expected, crypto.scryptSync(password, parts.salt, 64)) : false;
}

/* ------------------------------------------------------------------ */
/* Session signing (Node runtime counterpart of lib/session.ts)       */
/* ------------------------------------------------------------------ */

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded + "=".repeat((4 - (padded.length % 4)) % 4), "base64");
}

/**
 * One master secret, several purpose-bound keys: a key leaked or rotated for
 * one job (cookies, SMTP encryption, QR tokens) says nothing about the others.
 * Must stay in step with cookieKeyBytes() in session.ts (edge runtime).
 */
export function deriveKey(purpose: string, secret = sessionSecret()): Buffer {
  return crypto.createHmac("sha256", secret).update(`kwsmun/${purpose}`).digest();
}

export function signSession(
  payload: SessionPayload,
  secret = sessionSecret(),
): string {
  const data = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac("sha256", deriveKey("cookie-signing/v1", secret))
    .update(data)
    .digest();
  return `${data}.${base64UrlEncode(signature)}`;
}

export function verifySession(
  token: string | undefined | null,
  secret = sessionSecret(),
): SessionPayload | null {
  if (!token) return null;
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;
  try {
    const expected = crypto
      .createHmac("sha256", deriveKey("cookie-signing/v1", secret))
      .update(data)
      .digest();
    const provided = base64UrlDecode(signature);
    if (expected.length !== provided.length) return null;
    if (!crypto.timingSafeEqual(expected, provided)) return null;
    const payload = JSON.parse(
      base64UrlDecode(data).toString("utf8"),
    ) as SessionPayload;
    if (!payload?.exp || payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Credential generators                                               */
/* ------------------------------------------------------------------ */

// No 0/O, 1/I/L to keep PINs readable over the phone.
const PIN_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generatePin(length = 6): string {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += PIN_ALPHABET[crypto.randomInt(PIN_ALPHABET.length)];
  }
  return out;
}

export function generateToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function generateGateToken(): string {
  // UUID-shaped HMAC token: random, unguessable, and easy to scan.
  const id = crypto.randomUUID();
  const mac = crypto
    .createHmac("sha256", deriveKey("qr-token/v1"))
    .update(id)
    .digest("hex")
    .slice(0, 24);
  return `${id}.${mac}`;
}

/* ------------------------------------------------------------------ */
/* SMTP password encryption at rest                                    */
/* ------------------------------------------------------------------ */

function legacyEncryptionKey() {
  return crypto.createHash("sha256").update(sessionSecret()).digest();
}

function encryptionKey() {
  return deriveKey("smtp-encryption/v2");
}

export function encryptSecret(value: string): string {
  if (!value) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `enc:v2:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(value: string): string {
  if (!value) return "";
  if (!value.startsWith("enc:v")) return value;
  try {
    const [, version, ivB64, tagB64, dataB64] = value.split(":");
    // v1 values were encrypted with the undivided master secret; still readable.
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      version === "v1" ? legacyEncryptionKey() : encryptionKey(),
      Buffer.from(ivB64, "base64"),
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return "";
  }
}

