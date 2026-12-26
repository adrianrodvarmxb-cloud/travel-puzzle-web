// REQ-11162 REQ-11754: catálogo completo para asistentes de IA (/llms-full.txt), sin FREETOUR.
import { describe, expect, it } from "vitest";
import { llmsFullTxt } from "./llms-full";
import type { CountryNode, TourCardModel } from "@/destinations/lib/catalog";

const card = (o: Partial<TourCardModel>): TourCardModel => ({ id: "1", href: "/destinos/ar/bariloche/x", title: "X", provider: null, image: null, isFreeTour: false, price: 0, currency: "USD", rating: null, reviews: 0, duration: null, kind: "paid", updatedAt: "2026-12-01", ...o });
const city = (o: Record<string, unknown>) => ({ id: 1, slug: "bariloche", name: "Bariloche", href: "/destinos/ar/bariloche", guide: null, guideUpdatedAt: null, activeTours: 1, indexableTours: 1, indexed: true, freeTours: [], paidTours: [], ownTrips: [], transportTrips: [], ...o });
const tree = (cities: unknown[], indexable = true) => [{ id: 1, iso2: "AR", slug: "ar", name: "Argentina", href: "/destinos/ar", indexable, cities }] as unknown as CountryNode[];

describe("REQ-11162: catálogo para asistentes de IA", () => {
  it("REQ-11162: lista por país y ciudad cada ficha indexable con su URL absoluta, duración y formato", () => {
    const t = tree([city({ paidTours: [card({ title: "Circuito Chico", href: "/destinos/ar/bariloche/circuito-chico", duration: "4 horas", formato: "excursion-dia", providerId: "tangol" })] })]);
    const out = llmsFullTxt({ siteUrl: "https://travelpuzzle.com.mx/", tree: t });
    expect(out).toContain("# Travel Puzzle · catálogo completo");
    expect(out).toContain("## Argentina");
    expect(out).toContain("### Bariloche");
    expect(out).toContain("- [Circuito Chico](https://travelpuzzle.com.mx/destinos/ar/bariloche/circuito-chico): Excursión de un día · 4 horas");
  });
  // REQ-11197 reemplaza la exclusión de FREETOUR (Elías, 7-12-2026: los buscadores de IA pueden consultar sus fichas).
  it("REQ-11197: lista las fichas de FREETOUR como las demás y nunca nombra a FREETOUR; sin fichas, la ciudad no sale", () => {
    const t = tree([city({ freeTours: [card({ title: "Free tour centro (FREETOUR.com)", href: "/destinos/ar/bariloche/free-tour-centro", isFreeTour: true, kind: "free", providerId: "freetour", provider: "FREETOUR.com", formato: "Freetour" })] })]);
    const out = llmsFullTxt({ siteUrl: "https://travelpuzzle.com.mx", tree: t });
    expect(out).toContain("- [Free tour centro](https://travelpuzzle.com.mx/destinos/ar/bariloche/free-tour-centro)");
    expect(out).not.toMatch(/freetour/i);
    expect(llmsFullTxt({ siteUrl: "https://travelpuzzle.com.mx", tree: tree([city({})]) })).not.toContain("### Bariloche");
  });
  // REQ-11754 reemplaza «solo indexables» y «sin precios» de REQ-11162 (PO, 22-12-2026: «todo el catálogo de todos los proveedores»).
  it("REQ-11754: lista también las fichas de países y ciudades chicos, con el total en el encabezado", () => {
    const paid = [card({ title: "Kayak", price: 99, providerId: "tangol" })];
    const out = llmsFullTxt({ siteUrl: "https://a.mx", tree: tree([city({ indexed: false, paidTours: paid })], false) });
    expect(out).toContain("Kayak");
    expect(out).toContain("Las 1 experiencias");
    expect(out).toContain("en 1 ciudades de 1 países");
  });
  it("REQ-11754: tipo y duración legibles y el precio «Desde» en pesos; el free tour, sin precio", () => {
    const rates = { USD: 20, EUR: 22, date: "2026-12-22" };
    const out = llmsFullTxt({ siteUrl: "https://a.mx", rates, tree: tree([city({
      paidTours: [card({ title: "Kayak", price: 100, currency: "USD", providerId: "tangol", duration: "10:00", formato: "tour" })],
      freeTours: [card({ title: "Centro a pie", href: "/destinos/ar/bariloche/centro", kind: "free", isFreeTour: true, formato: "pieza-libre", providerId: "freetour" })],
      ownTrips: [card({ title: "Ruta", href: "/destinos/ar/bariloche/ruta", kind: "own", ownPrice: { amount: 1000, currency: "USD" }, priceLabel: "x", durationDays: 3 })],
    })]) });
    expect(out).toMatch(/Kayak\]\([^)]+\): .+ · 10 h · Desde .*2,060/);
    expect(out).toMatch(/Centro a pie\]\([^)]+\): Free tour\n/);
    expect(out).toMatch(/Ruta\]\([^)]+\): 3 días · Desde .*20,600/);
    expect(out).not.toMatch(/pieza-libre|10:00|gratis/i);
  });
  it("REQ-12200: en cada ciudad, primero lo que tiene costo y al final los free tours", () => {
    const out = llmsFullTxt({ siteUrl: "https://a.mx", tree: tree([city({
      freeTours: [card({ title: "Centro a pie", isFreeTour: true, kind: "free", providerId: "freetour" })],
      paidTours: [card({ title: "Kayak", price: 100, providerId: "tangol" })],
      ownTrips: [card({ title: "Ruta", kind: "own" })],
    })]) });
    expect(out.indexOf("Centro a pie")).toBeGreaterThan(Math.max(out.indexOf("Kayak"), out.indexOf("Ruta")));
  });
  it("REQ-11162: un viaje propio sale una sola vez, en su ciudad canónica", () => {
    const own = card({ title: "Ruta del vino", kind: "own", href: "/destinos/ar/mendoza/ruta-del-vino" });
    const t = tree([city({ ownTrips: [own] }), city({ id: 2, slug: "mendoza", name: "Mendoza", href: "/destinos/ar/mendoza", ownTrips: [own] })]);
    expect(llmsFullTxt({ siteUrl: "https://a.mx", tree: t }).match(/Ruta del vino/g)).toHaveLength(1);
  });
  it("REQ-11919: las páginas de atracción indexadas salen en su ciudad, con su enlace y cuántos tours comparan; con menos de 3 tours, no", () => {
    const glaciar = (n: number) => Array.from({ length: n }, (_, i) => card({ id: String(i), title: `Perito Moreno ${i}`, href: `/destinos/ar/el-calafate/t${i}`, providerId: "tangol", price: 50 }));
    const de = (n: number) => llmsFullTxt({ siteUrl: "https://a.mx", tree: tree([city({ slug: "el-calafate", name: "El Calafate", href: "/destinos/ar/el-calafate", paidTours: glaciar(n) })]) });
    expect(de(3)).toMatch(/### El Calafate\n\n- \[[^\]]+\]\(https:\/\/a\.mx\/destinos\/ar\/el-calafate\/perito-moreno\): compara 3 opciones/);
    expect(de(2)).not.toContain("/perito-moreno)");
  });
  it("REQ-11162: llms.txt enlaza el catálogo completo", async () => {
    const { llmsTxt } = await import("./robots");
    expect(llmsTxt({ siteUrl: "https://a.mx", destinations: [] })).toContain("(https://a.mx/llms-full.txt)");
  });
});
