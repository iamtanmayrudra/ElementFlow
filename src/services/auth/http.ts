import { NextResponse } from "next/server";

/*
 * Request checks shared by the auth routes. The session cookie is SameSite=Lax,
 * and these checks add two more layers: a JSON-only body (a cross-site HTML
 * form cannot send one without a CORS preflight) and an Origin match.
 */

export const MAX_AUTH_BODY_BYTES = 4_096;

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  // Non-browser clients send no Origin; the cookie rules still apply to them.
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}

/** First hop of x-forwarded-for; behind a trusted proxy only. */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "local";
}

export type JsonBodyResult =
  | { ok: true; value: unknown }
  | { ok: false; status: number; message: string };

export async function readJsonBody(
  request: Request,
  maxBytes: number = MAX_AUTH_BODY_BYTES,
): Promise<JsonBodyResult> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) {
    return { ok: false, status: 415, message: "Send the request as JSON." };
  }
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) {
    return { ok: false, status: 413, message: "The request is too large." };
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) {
    return { ok: false, status: 413, message: "The request is too large." };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400, message: "The request is not valid JSON." };
  }
}

export function errorJson(
  status: number,
  message: string,
  headers?: HeadersInit,
): NextResponse {
  return NextResponse.json({ ok: false, error: { message } }, { status, headers });
}
