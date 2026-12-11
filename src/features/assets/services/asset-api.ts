/*
 * Browser client for uploaded images. The session cookie identifies the account;
 * the server decides which images belong to it.
 */

export interface AssetSummary {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
  /** Site-relative path the image is served from; usable as an Image element's source. */
  url: string;
}

export class AssetApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AssetApiError";
  }
}

async function parse<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => null)) as
    | ({ error?: { message?: string } } & T)
    | null;
  if (!response.ok) {
    throw new AssetApiError(
      data?.error?.message ?? "The request failed. Try again.",
      response.status,
    );
  }
  return data as T;
}

export async function listAssets(): Promise<AssetSummary[]> {
  const data = await parse<{ assets: AssetSummary[] }>(await fetch("/api/assets"));
  return data.assets;
}

export async function uploadAsset(file: File): Promise<AssetSummary> {
  const body = new FormData();
  body.append("file", file);
  const data = await parse<{ asset: AssetSummary }>(
    await fetch("/api/assets", { method: "POST", body }),
  );
  return data.asset;
}

export async function deleteAsset(id: string): Promise<void> {
  await parse<{ ok: boolean }>(
    await fetch(`/api/assets/${encodeURIComponent(id)}`, { method: "DELETE" }),
  );
}

export const ACCEPTED_IMAGE_TYPES = "image/png,image/jpeg,image/gif,image/webp";

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
