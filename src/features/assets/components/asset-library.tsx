"use client";

import { ImageIcon, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/feedback/empty-state";
import {
  ACCEPTED_IMAGE_TYPES,
  AssetApiError,
  deleteAsset,
  formatFileSize,
  listAssets,
  uploadAsset,
  type AssetSummary,
} from "../services/asset-api";

interface AssetLibraryProps {
  /** "manage": upload and delete. "pick": choose one image to use. */
  mode: "manage" | "pick";
  /** In pick mode, the image currently in use, highlighted in the grid. */
  selectedUrl?: string;
  onPick?: (asset: AssetSummary) => void;
  /** Called with each new upload, so a picker can use it straight away. */
  onUploaded?: (asset: AssetSummary) => void;
}

function messageFor(error: unknown): string {
  return error instanceof AssetApiError ? error.message : "Something went wrong. Try again.";
}

/** The account's uploaded images, with upload and (in manage mode) delete. */
export function AssetLibrary({ mode, selectedUrl, onPick, onUploaded }: AssetLibraryProps) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [assets, setAssets] = useState<AssetSummary[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listAssets()
      .then((list) => {
        if (active) setAssets(list);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAssets([]);
        toast.error(messageFor(error));
      });
    return () => {
      active = false;
    };
    // The list loads once; uploads and deletes update it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const asset = await uploadAsset(file);
      setAssets((current) => [asset, ...(current ?? [])]);
      toast.success(`Uploaded "${asset.name}".`);
      onUploaded?.(asset);
    } catch (error) {
      toast.error(messageFor(error));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function remove(asset: AssetSummary) {
    setBusyId(asset.id);
    try {
      await deleteAsset(asset.id);
      setAssets((current) => (current ?? []).filter((a) => a.id !== asset.id));
      toast.success(`Deleted "${asset.name}".`);
    } catch (error) {
      toast.error(messageFor(error));
    } finally {
      setBusyId(null);
      setConfirmingId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          <Upload aria-hidden="true" />
          {uploading ? "Uploading…" : "Upload image"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES}
          className="sr-only"
          aria-label="Upload an image"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        <p className="text-xs text-muted-foreground">PNG, JPEG, GIF or WebP, up to 5 MB.</p>
      </div>

      {assets === null ? (
        <p className="text-sm text-muted-foreground" role="status">
          Loading images…
        </p>
      ) : assets.length === 0 ? (
        <EmptyState
          icon={<ImageIcon />}
          title="No images yet"
          description="Upload an image to use it in any Image element, in any component."
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {assets.map((asset) => {
            const selected = mode === "pick" && selectedUrl === asset.url;
            const thumbnail = (
              // Plain <img>: uploads are served by this app and need no optimisation.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={asset.url}
                alt=""
                loading="lazy"
                decoding="async"
                className="aspect-square w-full rounded-md bg-muted object-contain"
              />
            );
            return (
              <li key={asset.id} className="min-w-0 space-y-1.5">
                {mode === "pick" ? (
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Use ${asset.name}`}
                    onClick={() => onPick?.(asset)}
                    className={`block w-full rounded-md p-1 text-left ring-offset-2 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary ${selected ? "ring-2 ring-primary" : "ring-1 ring-border"}`}
                  >
                    {thumbnail}
                  </button>
                ) : (
                  <div className="rounded-md p-1 ring-1 ring-border">{thumbnail}</div>
                )}
                <p className="truncate text-xs font-medium" title={asset.name}>
                  {asset.name}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {formatFileSize(asset.size)}
                  </span>
                  {mode === "manage" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant={confirmingId === asset.id ? "destructive" : "ghost"}
                      disabled={busyId === asset.id}
                      aria-label={`Delete ${asset.name}`}
                      onBlur={() => setConfirmingId(null)}
                      onClick={() => {
                        if (confirmingId === asset.id) {
                          void remove(asset);
                        } else {
                          setConfirmingId(asset.id);
                        }
                      }}
                    >
                      {confirmingId === asset.id ? "Confirm" : "Delete"}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
