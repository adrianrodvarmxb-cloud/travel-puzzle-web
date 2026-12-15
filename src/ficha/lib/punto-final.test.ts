// REQ-10901: punto final y regreso en el bloque 11 «Punto de encuentro» de la ficha única.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fixture from "../../../tests/fixtures/trips/tas-mys-01-malasia-esencial.json";
import { tripToFicha, type TripInput } from "../adapters/trip";
import { checkFicha } from "../schemas/ficha";
import { blocksFor } from "./blocks";
import { fichaEjemplo } from "./fixtures";
import { endPointView, practicalText } from "./practical-view";
import { fichaViews } from "./page-views";
import { tripFichaInput } from "./trip-input";
import { PuntoEncuentroBlock } from "@/components/ficha/blocks/PuntoEncuentroBlock";

const KBR = "Aeropuerto de Kota Bharu (KBR), o Kota Bharu / Langkawi con extensión de playa";
const base = (row: Partial<TripInput["row"]> = {}, texts: Partial<TripInput["texts"]> = {}): TripInput => ({
  row: { ...(fixture as unknown as TripInput["row"]), ...row },
  texts: { title: fixture.titleEs, summary: fixture.summaryEs, description: fixture.descriptionEs, ...texts },
  gallery: [], city: { slug: "kuala-lumpur", name: "Kuala Lumpur" }, country: { code: "MY", name: "Malasia" }, lang: "es",
  taxonomy: { tipo: null, temas: [], atributos: [] }, format: "circuito", map: null, agencyName: null,
});
const T = { heading: practicalText("puntoDeEncuentro", "es"), directions: practicalText("comoLlegar", "es"), zone: practicalText("zona", "es"), zoneNote: practicalText("zonaNota", "es") };
const ctx = { faq: 0, reviews: 0, crossSell: 0, others: 0, milaEnabled: false, freetourFaqEnabled: false };

describe("REQ-10901: punto final y regreso en el bloque 11", () => {
  it("REQ-10901: el adaptador de viajes manda `endPoint` al modelo (en el idioma pedido) y ya no como nota suelta; sin dato, null", () => {
    const f = tripToFicha(base());
    expect(f.endPoint).toEqual({ text: KBR, lat: null, lng: null });
    expect(f.notes).not.toContain(KBR);
    expect(checkFicha(f).ok).toBe(true);
    expect(tripToFicha(base({}, { endPoint: "Kota Bharu Airport (KBR)" })).endPoint?.text).toBe("Kota Bharu Airport (KBR)");
    expect(tripToFicha(base({ endPoint: "" })).endPoint).toBeNull();
    expect(tripToFicha(base({ endPoint: "   " })).endPoint).toBeNull();
  });

  it("REQ-10901: la entrada del adaptador toma `endPoint` de las traducciones con respaldo en español", () => {
    const trip = { ...(fixture as never as Record<string, unknown>), cities: ["Kuala Lumpur"], countries: ["MY"], images: [], meetingPoints: [], extras: [] };
    const tr = { en: { endPoint: { text: "Kota Bharu Airport (KBR)" } } };
    const en = tripFichaInput({ trip: trip as never, translations: tr as never, agencyName: null }, { lang: "en", env: {} as never, siteUrl: "https://travelpuzzle.com.mx" });
    expect(en.texts.endPoint).toBe("Kota Bharu Airport (KBR)");
    const es = tripFichaInput({ trip: trip as never, translations: tr as never, agencyName: null }, { lang: "es", env: {} as never, siteUrl: "https://travelpuzzle.com.mx" });
    expect(es.texts.endPoint).toBe(KBR);
  });

  it("REQ-10901: termina en otro lugar → «Termina en: …»; con coordenadas, enlace al mapa; mismo punto → lo dice; sin dato, nada", () => {
    expect(endPointView({ text: KBR, lat: null, lng: null }, "Aeropuerto de Kuala Lumpur", "es")).toEqual({ kind: "text", label: "Termina en", text: KBR });
    expect(endPointView({ text: "Plaza Mayor", lat: 40.4155, lng: -3.7074 }, "Puerta del Sol", "es")).toEqual({ kind: "map", label: "Termina en", text: "Plaza Mayor", mapUrl: "https://www.google.com/maps/search/?api=1&query=40.4155,-3.7074" });
    expect(endPointView({ text: "Puerta del Sol", lat: null, lng: null }, "  puerta del sol ", "es")).toEqual({ kind: "same", text: "Regresa al mismo punto de encuentro." });
    expect(endPointView({ text: "Mismo punto de inicio", lat: null, lng: null }, "Puerta del Sol", "es")?.kind).toBe("same");
    expect(endPointView({ text: "Same as meeting point", lat: null, lng: null }, null, "en")).toEqual({ kind: "same", text: "Returns to the meeting point." });
    expect(endPointView({ text: "Plaza", lat: 0, lng: 0 }, null, "es")?.kind).toBe("text");
    expect(endPointView(null, "Plaza", "es")).toBeNull();
    expect(endPointView(undefined, "Plaza", "es")).toBeNull();
  });

  it("REQ-10901: el bloque 11 pinta el punto final; sin punto de encuentro pero con punto final, el bloque sale igual", () => {
    const view = endPointView({ text: KBR, lat: null, lng: null }, null, "es");
    const html = renderToStaticMarkup(createElement(PuntoEncuentroBlock, { view: { kind: "text", title: "Aeropuerto de Kuala Lumpur" }, end: view, text: T }));
    expect(html).toContain("data-punto-final");
    expect(html).toContain(`Termina en: ${KBR}`);
    const map = renderToStaticMarkup(createElement(PuntoEncuentroBlock, { view: null, end: endPointView({ text: "Plaza Mayor", lat: 40.4155, lng: -3.7074 }, null, "es"), text: T }));
    expect(map).toContain("Plaza Mayor");
    expect(map).toContain("https://www.google.com/maps/search/?api=1&amp;query=40.4155,-3.7074");
    expect(renderToStaticMarkup(createElement(PuntoEncuentroBlock, { view: null, end: null, text: T }))).toBe("");
  });

  it("REQ-10901: la vista lleva el punto final y `blocksFor` muestra el bloque con solo punto final (todos los proveedores)", () => {
    const f = { ...fichaEjemplo(), meeting: { kind: "none" as const, title: null }, endPoint: { text: "Plaza Mayor", lat: null, lng: null } };
    expect(blocksFor(f, ctx)).toContain("punto-de-encuentro");
    expect(blocksFor({ ...f, endPoint: null }, ctx)).not.toContain("punto-de-encuentro");
    const v = fichaViews({ f, flags: {}, today: "2026-12-11", whatsapp: null, prefill: {}, reviews: { items: [], total: 0 }, transport: [], kiwitaxi: null, others: { paid: [], free: [], includePaid: true } } as never);
    expect(v["punto-de-encuentro"]?.end).toEqual({ kind: "text", label: "Termina en", text: "Plaza Mayor" });
  });
});
