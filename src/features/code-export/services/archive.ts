import JSZip from "jszip";
import type { GeneratedFile } from "@/core/generators";
import type { ExportMode } from "@/core/generators";
import type { Framework } from "@/core/schema/framework";

/** A ZIP of the generated files, with the paths the generator chose. */
export async function buildArchive(
  files: readonly GeneratedFile[],
): Promise<Blob> {
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.path, file.content);
  }
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

export function archiveFileName(
  slug: string,
  framework: Framework,
  mode: ExportMode,
): string {
  return `${slug}-${framework}-${mode}.zip`;
}
