import { NextResponse } from "next/server";
import { userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin, readJsonBody } from "@/services/auth/http";
import { createComponent } from "@/services/documents/component-workspace";
import { getDocumentStore } from "@/services/documents/document-store";
import { MAX_COMPONENT_BODY_BYTES, workspaceErrorResponse } from "@/services/documents/http";

/** Create a component for the signed-in user. Fails with 409 if the id is taken. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");

  const body = await readJsonBody(request, MAX_COMPONENT_BODY_BYTES);
  if (!body.ok) return errorJson(body.status, body.message);
  const value = body.value as { document?: unknown } | null;

  try {
    const record = await createComponent(getDocumentStore(), user.id, value?.document, {
      plan: user.plan,
      sample: null,
    });
    return NextResponse.json({ ok: true, document: record.document, updatedAt: record.updatedAt }, { status: 201 });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
