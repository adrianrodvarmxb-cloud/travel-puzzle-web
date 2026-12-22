// REQ-11008 (lote 02): pruebas de las decisiones firmadas de la ficha única (docs/gates-ficha-unica-2026-11.md)
// que el código ya implementa y no tenían prueba con su folio.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import tangolFixture from "../../../tests/fixtures/tangol/tour-43-glaciar-perito-moreno.json";
import tripFixture from "../../../tests/fixtures/trips/tas-mys-01-malasia-esencial.json";
import freetourFixture from "../../../tests/fixtures/freetour/tour-30042-edimburgo.json";
import { tangolToFicha, type TangolInput } from "../adapters/tangol";
import { tripToFicha, type TripInput } from "../adapters/trip";
import { freetourToFicha, type FreetourInput } from "../adapters/freetour";
import { FichaView, type FichaBlockViews } from "@/components/ficha/FichaView";
import { BLOCK_ORDER, blocksFor, type BlockContext } from "./blocks";
import { titleView } from "./title";
import { milaBlockView } from "./closing-view";
import { panelView, type PanelContext } from "./panel-view";
import { panelPlan, type PanelFlags } from "./panel-plan";
import { completeTripBlockView } from "./cross-sell-view";
import { fichaPageViews, type PageViewsInput } from "./page-views";
import { tourOptionRecord } from "./option-records";
import { fichaEjemplo } from "./fixtures";
import type { FichaModel } from "./model";
import { isTravelerFavorite, FAVORITE_MIN_RATING, FAVORITE_MIN_REVIEWS } from "@/tours/lib/favorite";
import { FAVORITO_CRITERIO, GATE_GT1_FAVORITO } from "@/taxonomy/lib/gates";
import type { TransferCardView } from "@/trips/lib/transfer-card";

const tax = { tipo: { slug: "excursion-de-un-dia", label: "Excursión de un día" }, temas: [], atributos: [] };
const tangol = (row: Record<string, unknown> = {}): FichaModel => tangolToFicha({
  row: { ...(tangolFixture as unknown as Record<string, unknown>), ...row } as unknown as TangolInput["row"], translation: tangolFixture.translation,
  city: { slug: tangolFixture.city.slug, name: tangolFixture.city.name }, country: tangolFixture.country, lang: "es", taxonomy: tax, map: null,
});
const trip = (): FichaModel => tripToFicha({
  row: tripFixture as unknown as TripInput["row"],
  texts: { title: tripFixture.titleEs, summary: tripFixture.summaryEs, description: tripFixture.descriptionEs },
  gallery: tripFixture.images.map((im) => ({ url: `https://travelpuzzle.com.mx/img/${im.key}`, alt: im.alt })),
  city: { slug: "kuala-lumpur", name: "Kuala Lumpur" }, country: { code: "MY", name: "Malasia" }, lang: "es",
  taxonomy: { tipo: { slug: "circuito", label: "Circuito" }, temas: [], atributos: [] }, format: "circuito",
  map: { kind: "exact", lat: 2.7456, lng: 101.7072, directions: true }, agencyName: tripFixture.agencyName,
});
const freetour = (): FichaModel => freetourToFicha({
  row: freetourFixture as unknown as FreetourInput["row"], translation: freetourFixture.translation,
  city: { slug: freetourFixture.city.slug, name: freetourFixture.city.name }, country: freetourFixture.country, lang: "es",
  taxonomy: { tipo: { slug: "free-tour", label: "Free tour" }, temas: [], atributos: [] }, map: null,
});

const off: PanelFlags = { bookings: false, paidTours: false, directPurchase: false };
const ctx = (extra: Partial<PanelContext> = {}): PanelContext => ({
  visitorCountry: null, fx: null, whatsapp: "5215512345678", prefill: {}, milaEnabled: true, cartEnabled: true, ...extra,
});
const flags: PageViewsInput["flags"] = { bookings: true, paidTours: true, directPurchase: false, milaEnabled: true, freetourFaqEnabled: false, cartEnabled: true, cardHold: false };
const pageInput = (f: FichaModel): PageViewsInput => ({
  f, prefill: {}, whatsapp: "5215512345678", visitorCountry: "MX", fx: null, flags,
  reviews: { items: [], total: 0 }, transport: [], kiwitaxi: null, others: { paid: [], free: [], includePaid: true },
});

// REQ-10594
describe("REQ-10594: decisión 16, «Favorito de los viajeros» con una sola regla (4.9 y 180 reseñas)", () => {
  it("REQ-10594: la regla única es 4.9 y 180; la taxonomía usa la misma (gate D) y no los umbrales viejos 4.7/100 y 4.7/50", () => {
    expect([FAVORITE_MIN_RATING, FAVORITE_MIN_REVIEWS]).toEqual([4.9, 180]);
    expect(isTravelerFavorite({ rating: 4.9, reviews: 180 })).toBe(true);
    expect(isTravelerFavorite({ rating: 4.89, reviews: 5000 })).toBe(false);
    expect(isTravelerFavorite({ rating: 5, reviews: 179 })).toBe(false);
    expect(isTravelerFavorite({ rating: 4.7, reviews: 100 })).toBe(false);
    expect(GATE_GT1_FAVORITO).toBe("D");
    expect(FAVORITO_CRITERIO[GATE_GT1_FAVORITO]).toEqual({ minCalificacion: 4.9, minResenas: 180 });
  });

  it("REQ-10594: la ficha solo pinta «Favorito» con 4.9 y 180, aunque el modelo lo marque", () => {
    const base = { title: "T", provider: "ejemplo", lang: "es" as const };
    expect(titleView({ ...base, rating: { value: 4.8, count: 900, favorite: true } }).favorite).toBeNull();
    expect(titleView({ ...base, rating: { value: 4.9, count: 180, favorite: true } }).favorite).toBe("Favorito de los viajeros");
  });
});

// REQ-10595
describe("REQ-10595: decisión 17, opciones con y sin traslado en tabla propia, una columna por dato, como tarjetas", () => {
  it("REQ-10595: la migración 0036 crea la tabla TourOption con una columna por dato (traslado, tarifa, moneda, horario)", () => {
    const sql = readFileSync("migrations/0036_tour_option.sql", "utf8");
    expect(sql).toMatch(/CREATE TABLE "TourOption"/);
    for (const col of ["code", "description", "startTime", "currency", "rackAdult", "transferIncluded", "hoursBooking", "hoursCancelation"]) {
      expect(sql).toMatch(new RegExp(`"${col}" (TEXT|REAL|INTEGER)`));
    }
    expect(sql).not.toMatch(/"(net|neto|commission|comision)"/i);
  });

  it("REQ-10595: cada fila se lee como registro tipado (con / sin / no lo dice el traslado) y el bloque 12 la pinta como tarjeta", () => {
    expect(tourOptionRecord({ code: "A", transferIncluded: 1, rackAdult: 120, currency: "USD" })?.transferIncluded).toBe(true);
    expect(tourOptionRecord({ code: "B", transferIncluded: 0 })?.transferIncluded).toBe(false);
    expect(tourOptionRecord({ code: "C", transferIncluded: null })?.transferIncluded).toBeNull();
    expect(tourOptionRecord({ transferIncluded: 1 })).toBeNull();
    const f = fichaEjemplo();
    f.options = [
      { id: "con", name: "Con traslado", price: { amount: 120, currency: "USD", per: "person" }, transferIncluded: true, startTime: null },
      { id: "sin", name: "Sin traslado", price: { amount: 98, currency: "USD", per: "person" }, transferIncluded: false, startTime: null },
    ];
    const cards = fichaPageViews(pageInput(f)).views.opciones?.cards ?? [];
    expect(cards).toHaveLength(2);
    expect(cards.map((c) => c.priceLabel)).toEqual(["USD $120 por persona", "USD $98 por persona"]);
  });
});

// REQ-10597
describe("REQ-10597: decisión 19, sin precio tachado ni descuento", () => {
  it("REQ-10597: aunque el proveedor mande un precio anterior, la ficha solo lleva un precio (monto, moneda, por) y no pinta descuento", () => {
    const f = tangol({ priceBeforeDiscount: 999, discountPercent: 30, oldPrice: 999 });
    expect(f.price).not.toBeNull();
    expect(Object.keys(f.price!).sort()).toEqual(["amount", "currency", "per"]);
    const out = JSON.stringify(fichaPageViews(pageInput(f)));
    expect(out).not.toMatch(/999|tachad|descuento|discount|line-through|precio anterior/i);
  });
});

// REQ-10601
describe("REQ-10601: decisión 23, «Agregar a mi viaje» en toda ficha; circuitos y viajes a la medida «por cotizar»", () => {
  it("REQ-10601 REQ-11458: tour y circuito de agencia llevan el botón (FREETOUR no, REQ-11726); el circuito con precio fijo entra con precio aunque no se cobre en línea", () => {
    const view = (f: FichaModel) => panelView(f, panelPlan(f, off), ctx()).addToTrip;
    for (const f of [fichaEjemplo(), tangol(), trip()]) expect(view(f)?.label).toBe("Agregar a mi viaje");
    expect(view(freetour())).toBeNull(); // REQ-11726
    const circuito = view(trip())!;
    expect(circuito.quote).toBe(false); // REQ-11458 (PO, 17 dic 2026, opción 1)
    expect(circuito.note).toBeNull();
    expect(view({ ...trip(), price: null })!.note).toBe("Por cotizar");
  });
});

// REQ-10603
describe("REQ-10603: decisión 25, en celular el botón va en el cuerpo de la ficha y la barra fija no cambia", () => {
  it("REQ-10603: «Agregar» sale bajo el título solo en celular (lg:hidden) y la barra fija se pinta aparte", () => {
    const f = fichaEjemplo();
    const bc: BlockContext = { reviews: 0, faq: 0, crossSell: 0, others: 0, milaEnabled: true, freetourFaqEnabled: false };
    const views: FichaBlockViews = { titulo: { view: titleView({ title: f.title, rating: f.rating, provider: f.provider, lang: f.lang }) }, "en-breve": { text: f.brief, heading: "En breve" } };
    const out = renderToStaticMarkup(createElement(FichaView, {
      order: blocksFor(f, bc), views, mobileAdd: createElement("button", null, "Agregar a mi viaje"), mobileBar: createElement("nav", null, "barra"),
    }));
    const add = out.indexOf("data-agregar-celular");
    expect(add).toBeGreaterThan(out.indexOf('data-slot="titulo"'));
    expect(out).toMatch(/data-agregar-celular[^>]*class="[^"]*lg:hidden/);
    expect(out).toContain("<nav>barra</nav>");
    expect(out.indexOf("<nav>barra</nav>")).toBeGreaterThan(add);
  });
});

// REQ-10609
describe("REQ-10609: decisión 31, tarjeta de Kiwitaxi en todas las fichas menos las de FREETOUR", () => {
  const kiwi: TransferCardView = { id: "kiwitaxi-1", url: "https://kiwitaxi.example/x", title: "Traslado desde el aeropuerto", by: "Lo reservas con Kiwitaxi", external: true };
  it("REQ-10609: Tangol, agencia y ficha de ejemplo la llevan; FREETOUR nunca", () => {
    for (const f of [fichaEjemplo(), tangol(), trip()]) expect(completeTripBlockView(f, [], kiwi)?.affiliate?.id).toBe("kiwitaxi-1");
    expect(completeTripBlockView(freetour(), [], kiwi)).toBeNull();
    expect(completeTripBlockView({ ...fichaEjemplo(), provider: "freetour" }, [], kiwi)).toBeNull();
  });
});

// REQ-10614
describe("REQ-10614: decisión 36, la ficha no promete factura (CFDI) mientras no se defina con el contador", () => {
  it("REQ-10614: ninguna ficha (ejemplo, Tangol, circuito, FREETOUR) menciona factura ni CFDI", () => {
    for (const f of [fichaEjemplo(), tangol(), trip(), freetour()]) {
      expect(JSON.stringify(fichaPageViews(pageInput(f)))).not.toMatch(/factura|cfdi|invoice/i);
    }
  });
});

// REQ-10620
describe("REQ-10620: decisión 43, Mila al cierre de las preguntas frecuentes y acceso en el panel de reserva", () => {
  it("REQ-10620: el bloque de Mila va justo después de «Preguntas frecuentes» y el panel lleva el acceso a Mila", () => {
    expect(BLOCK_ORDER.indexOf("mila")).toBe(BLOCK_ORDER.indexOf("preguntas") + 1);
    const f = fichaEjemplo();
    expect(milaBlockView(f, "5215512345678", {})?.cta).toBe("Escribir a Mila");
    const advisor = panelView(f, panelPlan(f, off), ctx()).advisor!;
    expect(advisor.kind).toBe("mila");
    expect(advisor.cta).toBe("Escribir a Mila");
  });
});
