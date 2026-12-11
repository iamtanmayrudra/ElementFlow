import { NextResponse } from "next/server";
import { userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin } from "@/services/auth/http";
import { ASSET_ID_PATTERN, getAssetStore } from "@/services/assets/asset-store";

/** Serves one of the signed-in user's images. Only the owner can read it. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ASSET_ID_PATTERN.test(id)) return errorJson(400, "Invalid image id.");
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");

  const asset = await getAssetStore().get(user.id, id);
  if (!asset) return errorJson(404, "That image no longer exists.");

  return new NextResponse(Buffer.from(asset.bytes), {
    headers: {
      "Content-Type": asset.record.mimeType,
      "Content-Length": String(asset.bytes.byteLength),
      // Image ids never change content, so the browser may keep the bytes.
      "Cache-Control": "private, max-age=86400",
      // Uploads are served from this origin; never let a browser sniff them into something else.
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Deletes one of the signed-in user's images. Components that use it show a broken image. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ASSET_ID_PATTERN.test(id)) return errorJson(400, "Invalid image id.");
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");

  const removed = await getAssetStore().remove(user.id, id);
  if (!removed) return errorJson(404, "That image no longer exists.");
  return NextResponse.json({ ok: true });
}
