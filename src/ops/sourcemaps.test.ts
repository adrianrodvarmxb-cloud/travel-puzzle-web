import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("REQ-12547: la publicación no sube mapas de código", () => {
  it("REQ-12547: wrangler.jsonc apaga upload_source_maps (con observability prendida se suben solos y pasan de 60 MiB)", () => {
    expect(readFileSync("wrangler.jsonc", "utf8")).toMatch(/^\s*"upload_source_maps":\s*false,/m);
  });
});
