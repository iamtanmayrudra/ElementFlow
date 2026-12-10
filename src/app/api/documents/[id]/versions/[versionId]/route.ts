import { NextResponse } from "next/server";
import { userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin } from "@/services/auth/http";
import { COMPONENT_ID_PATTERN, deleteVersion } from "@/services/documents/component-workspace";
import { getDocumentStore } from "@/services/documents/document-store";
import { workspaceErrorResponse } from "@/services/documents/http";

/** Delete one version of the signed-in user's component. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; versionId: string }> },
) {
  const { id, versionId } = await params;
  if (!COMPONENT_ID_PATTERN.test(id)) return errorJson(400, "Invalid component id.");
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");

  try {
    await deleteVersion(getDocumentStore(), user.id, id, versionId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
