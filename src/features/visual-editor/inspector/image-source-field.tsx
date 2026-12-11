"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ComponentNode } from "@/core/schema/node.schema";
import { isSafeImageSrc } from "@/core/schema/url";
import { AssetLibrary } from "@/features/assets/components/asset-library";
import { useEditorStore } from "../store/editor-store-context";
import { TextField } from "./field-controls";
import type { PropFieldConfig } from "./prop-fields";

/**
 * The Image element's source: a preview, the account's uploaded images (with
 * upload), and the plain URL field for an external image.
 */
export function ImageSourceField({
  node,
  field,
}: {
  node: ComponentNode;
  field: PropFieldConfig;
}) {
  const updateNode = useEditorStore((s) => s.updateNode);
  const [browsing, setBrowsing] = useState(false);
  const raw = node.props[field.key];
  const src = typeof raw === "string" ? raw : "";
  const previewable = isSafeImageSrc(src);
  const id = `prop-${node.id}-${field.key}`;

  const setSrc = (url: string) => updateNode(node.id, { props: { [field.key]: url } });

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-3">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
          {previewable ? (
            // Plain <img>: the preview shows the same source the canvas uses.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" className="size-full object-contain" />
          ) : (
            <span className="text-[11px] text-muted-foreground">No image</span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">Image</span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            aria-expanded={browsing}
            onClick={() => setBrowsing((open) => !open)}
            className="w-full"
          >
            {browsing ? "Hide images" : "Upload or choose image"}
          </Button>
        </div>
      </div>

      {browsing ? (
        <div className="rounded-md border p-2">
          <AssetLibrary
            mode="pick"
            selectedUrl={src}
            onPick={(asset) => setSrc(asset.url)}
            onUploaded={(asset) => setSrc(asset.url)}
          />
        </div>
      ) : null}

      <TextField
        id={id}
        label="Image URL"
        hint={field.hint}
        placeholder={field.placeholder}
        value={src}
        onCommit={(raw) => setSrc(raw)}
      />
    </div>
  );
}
