import { NextResponse } from "next/server";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(message: string, status = 400, extra?: unknown) {
  return NextResponse.json(
    { error: message, ...(extra && typeof extra === "object" ? extra : {}) },
    { status },
  );
}

const MAX_JSON_CHARS = 256 * 1024;

/** Parses a JSON body, refusing anything far larger than the app ever sends. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    if (Number(request.headers.get("content-length") || 0) > MAX_JSON_CHARS) return null;
    const raw = await request.text();
    return raw.length > MAX_JSON_CHARS ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function parseId(value: string | undefined): number | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function searchParam(
  request: Request,
  key: string,
): string | null {
  const url = new URL(request.url);
  return url.searchParams.get(key);
}
