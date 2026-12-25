import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const f = (p: string) => readFileSync(p, "utf8");

describe("Pendientes menores de la auditoría UX del 22-12", () => {
  it("REQ-12270: el mes del calendario solo lleva mayúscula inicial («Abril de 2027», no «De»)", () => {
    for (const p of ["src/components/tours/one/ProviderDateCalendar.tsx", "src/components/tours/one/TourAvailabilityCalendar.tsx"]) {
      expect(f(p), p).not.toMatch(/[ "]capitalize[ "]/);
      expect(f(p), p).toContain("first-letter:uppercase");
    }
  });
  it("REQ-12271: la pantalla de error enlaza WhatsApp además de Reintentar", () => {
    const src = f("src/app/error.tsx");
    expect(src).toContain("https://wa.me/${WHATSAPP_NUMBER}");
    expect(src).toContain("reset()");
  });
  it("REQ-12272: los enlaces legales del pie miden 24 px o más de alto", () => {
    const src = f("src/components/home/v2/SiteFooter.tsx");
    for (const k of ["terms", "privacy"]) expect(src).toMatch(new RegExp(`LEGAL_PATHS\\.${k}\\} className="inline-block py-1\\.5 `));
  });
});
