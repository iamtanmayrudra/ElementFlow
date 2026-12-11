import { NextResponse } from "next/server";
import { userFromRequest } from "@/services/auth/accounts";
import { errorJson, isSameOrigin } from "@/services/auth/http";
import { MAX_ASSET_BYTES } from "@/services/assets/image-type";
import { AssetError, assetView, getAssetStore } from "@/services/assets/asset-store";

// Room for the multipart envelope around the file itself.
const MAX_UPLOAD_REQUEST_BYTES = MAX_ASSET_BYTES + 64 * 1024;

const STATUS: Record<AssetError["code"], number> = {
  invalid: 415,
  too_large: 413,
  quota: 409,
  not_found: 404,
};

/** The signed-in user's uploaded images, newest first. */
export async function GET(request: Request) {
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");
  const assets = await getAssetStore().list(user.id);
  return NextResponse.json({ assets: assets.map(assetView) });
}

/** Upload one image (multipart field "file"). The bytes decide the type, not the name. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return errorJson(403, "Request origin not allowed.");
  const user = await userFromRequest(request);
  if (!user) return errorJson(401, "Sign in to continue.");

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_REQUEST_BYTES) {
    return errorJson(413, "Images can be up to 5 MB.");
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return errorJson(400, "Choose an image to upload.");
  }
  if (!(file instanceof File)) return errorJson(400, "Choose an image to upload.");

  try {
    const record = await getAssetStore().put(user.id, {
      name: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
    return NextResponse.json({ ok: true, asset: assetView(record) }, { status: 201 });
  } catch (error) {
    if (error instanceof AssetError) return errorJson(STATUS[error.code], error.message);
    console.error("asset upload failed", error);
    return errorJson(500, "Something went wrong. Try again.");
  }
}
