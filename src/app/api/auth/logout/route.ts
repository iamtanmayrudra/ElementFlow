import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/services/auth/current-user";
import { errorJson, isSameOrigin } from "@/services/auth/http";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
