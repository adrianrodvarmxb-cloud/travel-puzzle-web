// REQ-11072 (pedido de ficha C6): pie de página compacto en celular.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(join(process.cwd(), "src/components/home/v2/SiteFooter.tsx"), "utf8");

describe("REQ-11072: pie compacto en celular, igual en escritorio", () => {
  it("REQ-11072: en celular los grupos van pegados (sin el hueco de 2.5 rem entre cada uno) y separados por una línea; en escritorio, como antes", () => {
    expect(src).toContain('data-pie="compacto"');
    expect(src).toContain("grid max-w-6xl gap-0 divide-y divide-white/10 md:mt-10 md:grid-cols-4 md:gap-10 md:divide-y-0");
    expect(src).not.toContain("grid max-w-6xl gap-10 md:grid-cols-4");
    expect(src).toContain("pt-8 text-white/80 md:pb-12 md:pt-12");
    expect(src).toContain("mt-6 max-w-6xl border-t md:mt-10");
  });
});
