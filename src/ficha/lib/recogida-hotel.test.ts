// REQ-10908: recogida en hotel en el bloque 11 «Punto de encuentro» de la ficha única (paridad con la plantilla vieja).
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fixture from "../../../tests/fixtures/trips/tas-mys-01-malasia-esencial.json";
import { tripToFicha, type TripInput } from "../adapters/trip";
import { checkFicha } from "../schemas/ficha";
import { blocksFor } from "./blocks";
import { fichaEjemplo } from "./fixtures";
import { pickupLine, practicalText } from "./practical-view";
import { fichaViews } from "./page-views";
import { PuntoEncuentroBlock } from "@/components/ficha/blocks/PuntoEncuentroBlock";

const base = (hotelPickup: unknown): TripInput => ({
  row: { ...(fixture as unknown as TripInput["row"]), hotelPickup: hotelPickup as boolean },
  texts: { title: fixture.titleEs, summary: fixture.summaryEs, description: fixture.descriptionEs },
  gallery: [],
  city: { slug: "kuala-lumpur", name: "Kuala Lumpur" },
  country: { code: "MY", name: "Malasia" },
  lang: "es",
  taxonomy: { tipo: null, temas: [], atributos: [] },
  format: "circuito",
  map: null,
  agencyName: null,
});
const T = { heading: practicalText("puntoDeEncuentro", "es"), directions: practicalText("comoLlegar", "es"), zone: practicalText("zona", "es"), zoneNote: practicalText("zonaNota", "es") };

describe("REQ-10908: «También te recogemos en tu hotel» en el bloque 11", () => {
  it("REQ-10908: el adaptador de viajes pasa `hotelPickup` al modelo (true/1 → true; false/0 → false; otro → null) y el esquema lo acepta", () => {
    expect(tripToFicha(base(true)).hotelPickup).toBe(true);
    expect(tripToFicha(base(1)).hotelPickup).toBe(true);
    expect(tripToFicha(base(false)).hotelPickup).toBe(false);
    expect(tripToFicha(base(0)).hotelPickup).toBe(false);
    expect(tripToFicha(base(undefined)).hotelPickup).toBeNull();
    expect(checkFicha(tripToFicha(base(true))).ok).toBe(true);
  });

  it("REQ-10908: la línea sale solo con recogida verdadera, en el idioma de la ficha (texto de la plantilla vieja en español)", () => {
    expect(pickupLine(true, "es")).toBe("También te recogemos en tu hotel.");
    expect(pickupLine(true, "en")).toBe("Hotel pickup also available.");
    for (const l of ["pt", "fr", "de", "it"] as const) expect(pickupLine(true, l)).toBeTruthy();
    expect(pickupLine(false, "es")).toBeNull();
    expect(pickupLine(null, "es")).toBeNull();
    expect(pickupLine(undefined, "es")).toBeNull();
  });

  it("REQ-10908: el bloque 11 pinta la línea junto al punto; sin punto pero con recogida, sale solo con la línea; sin ninguno, nada", () => {
    const con = renderToStaticMarkup(createElement(PuntoEncuentroBlock, { view: { kind: "text", title: "Lobby del hotel Hilton" }, pickup: pickupLine(true, "es"), text: T }));
    expect(con).toContain("Lobby del hotel Hilton");
    expect(con).toContain('data-recogida-hotel');
    expect(con).toContain("También te recogemos en tu hotel.");
    const solo = renderToStaticMarkup(createElement(PuntoEncuentroBlock, { view: null, pickup: pickupLine(true, "es"), text: T }));
    expect(solo).toContain("También te recogemos en tu hotel.");
    expect(renderToStaticMarkup(createElement(PuntoEncuentroBlock, { view: { kind: "text", title: "Plaza" }, pickup: pickupLine(false, "es"), text: T }))).not.toContain("recogemos");
    expect(renderToStaticMarkup(createElement(PuntoEncuentroBlock, { view: null, pickup: null, text: T }))).toBe("");
  });

  it("REQ-10908: la vista del bloque 11 lleva la línea y el bloque se vuelve visible con recogida aunque no haya punto (todos los proveedores)", () => {
    const f = { ...fichaEjemplo(), hotelPickup: true, meeting: { kind: "none" as const, title: null } };
    expect(blocksFor(f, { faq: 0, reviews: 0, crossSell: 0, others: 0, milaEnabled: false, freetourFaqEnabled: false })).toContain("punto-de-encuentro");
    const sin = { ...f, hotelPickup: false };
    expect(blocksFor(sin, { faq: 0, reviews: 0, crossSell: 0, others: 0, milaEnabled: false, freetourFaqEnabled: false })).not.toContain("punto-de-encuentro");
    const views = fichaViews({ f, flags: {}, today: "2026-12-11", whatsapp: null, prefill: {}, reviews: { items: [], total: 0 }, transport: [], kiwitaxi: null, others: { paid: [], free: [], includePaid: true } } as never);
    expect(views["punto-de-encuentro"]?.pickup).toBe("También te recogemos en tu hotel.");
  });
});
