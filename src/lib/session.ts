import type { AdminRole, ScannerType } from "./constants";

export type SessionType = "admin" | "delegate";

export type SessionPayload = {
  sub: number;
  type: SessionType;
  name: string;
  role?: AdminRole;
  scannerType?: ScannerType | null;
  /** Admin session version; bumping admins.session_version revokes older cookies. */
  sv?: number;
  /** Random id of this one sign-in, so signing out can revoke just this cookie. */
  jti?: string;
  code?: string;
  exp: number;
};

const encoder = new TextEncoder();

function base64UrlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Same derivation as deriveKey("cookie-signing/v1") in crypto.ts.
async function hmacKey(secret: string) {
  const master = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const derived = await crypto.subtle.sign(
    "HMAC",
    master,
    encoder.encode("kwsmun/cookie-signing/v1"),
  );
  return crypto.subtle.importKey(
    "raw",
    derived,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function verifySessionEdge(
  token: string | undefined | null,
  secret: string,
): Promise<SessionPayload | null> {
  if (!token) return null;
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;
  try {
    const key = await hmacKey(secret);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlDecode(signature) as unknown as BufferSource,
      encoder.encode(data),
    );
    if (!valid) return null;
    const decoded = new TextDecoder().decode(base64UrlDecode(data));
    const payload = JSON.parse(decoded) as SessionPayload;
    if (!payload?.exp || payload.exp * 1000 < Date.now()) return null;
    if (payload.type !== "admin" && payload.type !== "delegate") return null;
    return payload;
  } catch {
    return null;
  }
}

const DEV_FALLBACK_SECRET = "kwsmun-local-development-secret-change-me";

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  // Never sign production cookies with a secret that is published in the source.
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET is missing or too short. Run `npm run setup` to generate one in .env.",
    );
  }
  return DEV_FALLBACK_SECRET;
}
