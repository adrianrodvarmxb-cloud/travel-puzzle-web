// REQ-11008 (lote 01). npx vitest run src/destinations/lib/guias-index.req11008-l01.test.ts
import { describe, expect, it } from "vitest";
import { footerGuideLinks, guidesIndex, guidesLangs, FOOTER_GUIDE_COUNTRIES } from "./guias-index";
import type { CityGuide } from "./guia";

const guia = (pais: string, ciudad: string, en = false): CityGuide => ({
  pais, ciudad, nombre: ciudad, targetTerm: `guia ${ciudad}`, titulo: `Guía de ${ciudad}`, publishedAt: "2026-11-07",
  author: "editorial", origen: "agente-diario", enBreve: "x", sections: [], comoLoSabemos: "IA",
  ...(en ? { en: { nombre: `${ciudad} EN`, titulo: `${ciudad} guide`, targetTerm: `${ciudad} guide`, enBreve: "x", sections: [], comoLoSabemos: "AI" } } : {}),
} as CityGuide);

// REQ-3342
describe("REQ-3342: gates del frente de guías (A3 y B2)", () => {
  it("REQ-3342: A3: el pie lleva «Todas las guías» y como máximo 8 países", () => {
    const guias = ["cn", "in", "pe", "co", "np", "fr", "be", "jp", "mx", "ar"].map((p, i) => guia(p, `c${i}`));
    const links = footerGuideLinks(guidesIndex(guias, "es", (x) => x.toUpperCase()), "es");
    expect(FOOTER_GUIDE_COUNTRIES).toBe(8);
    expect(links[0]).toEqual({ href: "/guias", label: "Todas las guías" });
    expect(links.slice(1)).toHaveLength(8);
  });

  it("REQ-3342: B2: una guía escrita también en inglés publica /guias en español e inglés", () => {
    expect(guidesLangs([guia("cn", "pekin", true)])).toEqual(["es", "en"]);
    expect(guidesLangs([guia("cn", "pekin")])).toEqual(["es"]);
  });
});
