import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { generateComponent, generateStarter } from "@/core/generators";
import { coverageDocument } from "../fixtures/coverage-document";
import {
  archiveFileName,
  buildArchive,
} from "@/features/code-export/services/archive";

describe("export archive", () => {
  it("packs every generated file at its generated path", async () => {
    const result = await generateStarter(coverageDocument(), "react");
    const blob = await buildArchive(result.files);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());

    const names = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
    expect(names.sort()).toEqual(result.files.map((f) => f.path).sort());

    const readme = result.files.find((f) => f.path === "README.md");
    expect(await zip.file("README.md")?.async("string")).toBe(readme?.content);
  });

  it("packs component exports with nested paths", async () => {
    const result = await generateComponent(coverageDocument(), "laravel");
    const zip = await JSZip.loadAsync(
      await (await buildArchive(result.files)).arrayBuffer(),
    );
    expect(Object.keys(zip.files)).toContain(
      "resources/views/components/pricing-coverage.blade.php",
    );
  });

  it("names archives by document, framework and mode", () => {
    expect(archiveFileName("pricing-coverage", "vue", "starter")).toBe(
      "pricing-coverage-vue-starter.zip",
    );
  });
});
