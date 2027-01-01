import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

const src = (f: string) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");

describe("SEO", () => {
  it("REQ-12001: la paginación de /tours son enlaces con href", () => {
    const nav = src("components/tours/ToursPageClient.tsx").split('paginacion /* REQ-12361 */}')[1].split("</nav>")[0];
    expect(nav).not.toContain("<button");
    expect(src("components/tours/ToursPageClient.tsx")).toContain("href={pageHref(");
  });
  it("REQ-11999: el layout no hereda openGraph.url a todas las páginas", () => {
    const og = src("app/layout.tsx").split("openGraph: {")[1].split("}")[0];
    expect(og).not.toMatch(/\burl:/);
  });
  it("REQ-12002: el paso de reserva de un evento es noindex y responde 404 si no existe", () => {
    const p = src("app/events/[id]/page.tsx");
    expect(p).toContain("robots: { index: false");
    expect(p).toMatch(/status === 404\) notFound\(\)/);
  });
});
