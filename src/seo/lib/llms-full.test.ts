// REQ-11162: catálogo completo para asistentes de IA (/llms-full.txt), sin FREETOUR.
import { describe, expect, it } from "vitest";
import { llmsFullTxt } from "./llms-full";
import type { CountryNode, TourCardModel } from "@/destinations/lib/catalog";

const card = (o: Partial<TourCardModel>): TourCardModel => ({ id: "1", href: "/destinos/ar/bariloche/x", title: "X", provider: null, image: null, isFreeTour: false, price: 0, currency: "USD", rating: null, reviews: 0, duration: null, kind: "paid", updatedAt: "2026-12-01", ...o });
const city = (o: Record<string, unknown>) => ({ id: 1, slug: "bariloche", name: "Bariloche", href: "/destinos/ar/bariloche", guide: null, guideUpdatedAt: null, activeTours: 1, indexableTours: 1, indexed: true, freeTours: [], paidTours: [], ownTrips: [], transportTrips: [], ...o });
const tree = (cities: unknown[], indexable = true) => [{ id: 1, iso2: "AR", slug: "ar", name: "Argentina", href: "/destinos/ar", indexable, cities }] as unknown as CountryNode[];

describe("REQ-11162: catálogo para asistentes de IA", () => {
  it("REQ-11162: lista por país y ciudad cada ficha indexable con su URL absoluta, duración y formato", () => {
    const t = tree([city({ paidTours: [card({ title: "Circuito Chico", href: "/destinos/ar/bariloche/circuito-chico", duration: "4 horas", formato: "Tour guiado", providerId: "tangol" })] })]);
    const out = llmsFullTxt({ siteUrl: "https://travelpuzzle.com.mx/", tree: t });
    expect(out).toContain("# Travel Puzzle · catálogo completo");
    expect(out).toContain("## Argentina");
    expect(out).toContain("### Bariloche");
    expect(out).toContain("- [Circuito Chico](https://travelpuzzle.com.mx/destinos/ar/bariloche/circuito-chico): Tour guiado · 4 horas");
  });
  // REQ-11197 reemplaza la exclusión de FREETOUR (Elías, 7-12-2026: los buscadores de IA pueden consultar sus fichas).
  it("REQ-11197: lista las fichas de FREETOUR como las demás y nunca nombra a FREETOUR; sin fichas, la ciudad no sale", () => {
    const t = tree([city({ freeTours: [card({ title: "Free tour centro (FREETOUR.com)", href: "/destinos/ar/bariloche/free-tour-centro", isFreeTour: true, kind: "free", providerId: "freetour", provider: "FREETOUR.com", formato: "Freetour" })] })]);
    const out = llmsFullTxt({ siteUrl: "https://travelpuzzle.com.mx", tree: t });
    expect(out).toContain("- [Free tour centro](https://travelpuzzle.com.mx/destinos/ar/bariloche/free-tour-centro)");
    expect(out).not.toMatch(/freetour/i);
    expect(llmsFullTxt({ siteUrl: "https://travelpuzzle.com.mx", tree: tree([city({})]) })).not.toContain("### Bariloche");
  });
  it("REQ-11162: no lista países ni ciudades no indexables, ni precios (el precio vive en la ficha y su JSON-LD)", () => {
    const paid = [card({ title: "Kayak", price: 99, priceLabel: "Desde USD 99", providerId: "tangol" })];
    expect(llmsFullTxt({ siteUrl: "https://a.mx", tree: tree([city({ paidTours: paid })], false) })).not.toContain("Kayak");
    expect(llmsFullTxt({ siteUrl: "https://a.mx", tree: tree([city({ indexed: false, paidTours: paid })]) })).not.toContain("Kayak");
    expect(llmsFullTxt({ siteUrl: "https://a.mx", tree: tree([city({ paidTours: paid })]) })).not.toMatch(/99|USD/);
  });
  it("REQ-11162: un viaje propio sale una sola vez, en su ciudad canónica", () => {
    const own = card({ title: "Ruta del vino", kind: "own", href: "/destinos/ar/mendoza/ruta-del-vino" });
    const t = tree([city({ ownTrips: [own] }), city({ id: 2, slug: "mendoza", name: "Mendoza", href: "/destinos/ar/mendoza", ownTrips: [own] })]);
    expect(llmsFullTxt({ siteUrl: "https://a.mx", tree: t }).match(/Ruta del vino/g)).toHaveLength(1);
  });
  it("REQ-11162: llms.txt enlaza el catálogo completo", async () => {
    const { llmsTxt } = await import("./robots");
    expect(llmsTxt({ siteUrl: "https://a.mx", destinations: [] })).toContain("(https://a.mx/llms-full.txt)");
  });
});
