import { NextResponse } from "next/server";
import { userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin, readJsonBody } from "@/services/auth/http";
import { COMPONENT_ID_PATTERN, saveVersion } from "@/services/documents/component-workspace";
import { getDocumentStore } from "@/services/documents/document-store";
import { MAX_COMPONENT_BODY_BYTES, workspaceErrorResponse } from "@/services/documents/http";

/** Snapshot a component's current state into its version history. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!COMPONENT_ID_PATTERN.test(id)) return errorJson(400, "Invalid component id.");
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");

  const body = await readJsonBody(request, MAX_COMPONENT_BODY_BYTES);
  if (!body.ok) return errorJson(body.status, body.message);

  try {
    const version = await saveVersion(
      getDocumentStore(),
      user.id,
      id,
      (body.value ?? {}) as { document?: unknown; label?: unknown },
    );
    return NextResponse.json({ ok: true, version: { id: version.id, savedAt: version.savedAt, label: version.label } }, { status: 201 });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
