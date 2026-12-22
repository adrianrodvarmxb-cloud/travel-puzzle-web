// REQ-11761: página pilar como guía propia, con índice y guías de ciudad del destino.
import { describe, expect, it } from "vitest";
import { guidesIndexFor } from "@/destinations/guias";
import { GUIAS_PILAR } from "../content/pilares";
import { guiaDelPilar, guiasDelPilar } from "./pillar-guide";
import { PILLARS, pillarBySlug } from "./pillars";
import { tocFor } from "./toc";

const PROHIBIDO = /\bgratis\b|gratuit|oferta|descuento|última oportunidad|últimos lugares|no te lo puedes perder|irresistible|garantizad|el mejor|los mejores|\bmiles de\b/i;
const guias = Object.entries(GUIAS_PILAR);
const texto = (slug: string) => { const g = GUIAS_PILAR[slug]; return [g.respuesta, ...g.sections.flatMap((s) => [s.h2, s.answer, ...(s.list ?? [])])]; };

describe("REQ-11761: guía propia de cada pilar", () => {
  it("REQ-11761: cada guía es de un pilar activo, trae índice y cumple la venta ética", () => {
    for (const [slug, g] of guias) {
      expect(pillarBySlug(slug)?.status, slug).toBe("activo");
      expect(tocFor(g.sections.map((s) => s.h2)).length, slug).toBeGreaterThanOrEqual(4);
      for (const t of texto(slug)) expect(t, t).not.toMatch(PROHIBIDO);
    }
  });
  it("REQ-11761: cada guía enlaza a páginas del sitio y todo precio en pesos del catálogo lleva su fecha", () => {
    for (const [slug] of guias) {
      const ts = texto(slug);
      expect(ts.join(" "), slug).toMatch(/\]\(\/destinos\//);
      for (const t of ts) if (t.includes("MXN $")) expect(t, t).toMatch(/En diciembre de 2026/);
    }
  });
  it("REQ-11761: sin el OK de Adri y Claudia el texto solo se ve con borradores, y solo en español", () => {
    for (const [slug, g] of guias) {
      expect(guiaDelPilar(slug, "es", false)).toBe(g.aprobado ? g : null);
      expect(guiaDelPilar(slug, "es", true)).toBe(g);
      expect(guiaDelPilar(slug, "en", true)).toBeNull();
    }
    expect(guiaDelPilar("no-existe", "es", true)).toBeNull();
  });
  it("REQ-11761: las guías de ciudad son las del destino del pilar", () => {
    const index = guidesIndexFor("es");
    const de = (slug: string) => guiasDelPilar(pillarBySlug(slug)!, index).map((c) => c.href);
    expect(de("mexico")).toEqual(["/destinos/mx/ciudad-de-mexico#guia"]);
    expect(de("caribe-mexicano")).toContain("/destinos/mx/cancun#guia");
    expect(de("caribe-mexicano").join()).not.toMatch(/ciudad-de-mexico|puerto-escondido/);
    expect(de("europa").join()).toMatch(/\/fr\/paris/);
    for (const p of PILLARS.filter((x) => x.status === "activo")) expect(de(p.slug).length, p.slug).toBeGreaterThan(0);
  });
});
