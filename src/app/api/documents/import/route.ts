import { NextResponse } from "next/server";
import { userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin, readJsonBody } from "@/services/auth/http";
import { importComponents } from "@/services/documents/component-workspace";
import { getDocumentStore } from "@/services/documents/document-store";
import { MAX_IMPORT_BODY_BYTES, workspaceErrorResponse } from "@/services/documents/http";

/** Import components saved in this browser into the signed-in account. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");

  const body = await readJsonBody(request, MAX_IMPORT_BODY_BYTES);
  if (!body.ok) return errorJson(body.status, body.message);

  try {
    const summary = await importComponents(getDocumentStore(), user.id, body.value, {
      plan: user.plan,
      sample: null,
    });
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
