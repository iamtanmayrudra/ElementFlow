import { NextResponse } from "next/server";
import { userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin, readJsonBody } from "@/services/auth/http";
import { getComponentDocument } from "@/features/component-library/services/component-library.service";
import {
  COMPONENT_ID_PATTERN,
  deleteComponent,
  renameComponent,
  saveComponent,
} from "@/services/documents/component-workspace";
import { getDocumentStore } from "@/services/documents/document-store";
import { MAX_COMPONENT_BODY_BYTES, workspaceErrorResponse } from "@/services/documents/http";

/** Save the signed-in user's copy of a component (creates it on first save). */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!COMPONENT_ID_PATTERN.test(id)) return errorJson(400, "Invalid component id.");
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");

  const body = await readJsonBody(request, MAX_COMPONENT_BODY_BYTES);
  if (!body.ok) return errorJson(body.status, body.message);
  const value = body.value as { document?: unknown } | null;

  try {
    const record = await saveComponent(getDocumentStore(), user.id, value?.document, id, {
      plan: user.plan,
      sample: await getComponentDocument(id),
    });
    return NextResponse.json({ ok: true, updatedAt: record.updatedAt });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

/** Rename the signed-in user's copy (a built-in sample gets a copy). */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!COMPONENT_ID_PATTERN.test(id)) return errorJson(400, "Invalid component id.");
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");

  const body = await readJsonBody(request, 4 * 1024);
  if (!body.ok) return errorJson(body.status, body.message);
  const value = body.value as { name?: unknown } | null;

  try {
    const record = await renameComponent(
      getDocumentStore(),
      user.id,
      id,
      value?.name,
      await getComponentDocument(id),
    );
    return NextResponse.json({ ok: true, name: record.document.name, updatedAt: record.updatedAt });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

/** Delete the signed-in user's saved copy; a sample reverts to its original. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!COMPONENT_ID_PATTERN.test(id)) return errorJson(400, "Invalid component id.");
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");

  try {
    await deleteComponent(getDocumentStore(), user.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
