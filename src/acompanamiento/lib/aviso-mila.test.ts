import { describe, expect, it } from "vitest";
import { avisoMilaCompra, avisoMilaViaje, ESTADO_MILA, kindMila } from "./aviso-mila";

const COMPRA = { ref: "SOL-20261213-AB12", telefono: "+52 1 618 448 6729", idioma: "es" as const, nombre: "Ana López", viaje: "City tour · Regular", fecha: "2026-12-20", hora: "10:00", personas: 2, confirmacion: "OX2528", puntoEncuentro: "Florida 165" };

describe("REQ-11415: aviso «confirmada» a Mila en las compras con API (Tangol y Big Bus)", () => {
  it("REQ-11415: arma el cuerpo de REQ-075 con número de confirmación, folio del sitio, teléfono y cobrado", () => {
    expect(avisoMilaCompra(COMPRA)).toEqual({ negocio: "travel-puzzle", folio: "SOL-20261213-AB12", estado: "confirmada", telefono: "+5216184486729", idioma: "es", nombre: "Ana López",
      viaje: "City tour · Regular", fecha: "2026-12-20", hora: "10:00", personas: 2, confirmacion: "OX2528", puntoEncuentro: "Florida 165", cobrado: true });
  });
  it("REQ-11415: sin número de confirmación, sin teléfono o con folio que no es SOL-/TP- no hay aviso", () => {
    expect(avisoMilaCompra({ ...COMPRA, confirmacion: null })).toBeNull();
    expect(avisoMilaCompra({ ...COMPRA, telefono: "" })).toBeNull();
    expect(avisoMilaCompra({ ...COMPRA, ref: "FT-12345" })).toBeNull();
  });
});

describe("REQ-11416: avisos de recordatorio, día del tour y reseña", () => {
  it("REQ-11416: cada correo del acompañamiento tiene su estado de Mila y su marca propia", () => {
    expect(ESTADO_MILA).toEqual({ reminder48: "recordatorio", dayOf: "dia_tour", review: "resena" });
    expect(kindMila("dayOf")).toBe("mila_dia_tour");
  });
  it("REQ-11416: recordatorio con hora y punto; reseña sin ellos; sin hora ni punto el recordatorio no sale", () => {
    const base = { ref: "SOL-20261213-AB12", telefono: "6184486729", idioma: "en" as const, nombre: "Ana", viaje: "City tour", fecha: "2026-12-20" };
    expect(avisoMilaViaje("reminder48", { ...base, hora: "10:00", puntoEncuentro: "Florida 165", confirmacion: "OX2528" }))
      .toMatchObject({ estado: "recordatorio", idioma: "en", hora: "10:00", puntoEncuentro: "Florida 165" });
    expect(avisoMilaViaje("reminder48", { ...base, hora: "10:00", confirmacion: "OX2528" })).not.toHaveProperty("confirmacion");
    expect(avisoMilaViaje("review", base)).toMatchObject({ estado: "resena" });
    expect(avisoMilaViaje("dayOf", { ...base, hora: null, puntoEncuentro: null })).toBeNull();
  });
});

describe("REQ-11415: Tangol cobrado con OK del PO (needs_po) también avisa «confirmada»", () => {
  it("REQ-11415: toma la confirmación de la reserva de Tangol confirmada; sin ella no hay aviso", async () => {
    const { avisoMilaCobroPO } = await import("./aviso-mila");
    const s = { ref: "SOL-20261213-AB12", phone: "6184486729", language: "es", firstName: "Ana", tripTitle: "City tour", date: "2026-12-20", time: "09:00", adults: 2, children: 0, infants: 0 };
    expect(avisoMilaCobroPO(s, [{ provider: "tangol", status: "CONFIRMED", supplierReference: " TG-9 " }])).toMatchObject({ estado: "confirmada", confirmacion: "TG-9", hora: "09:00", personas: 2, cobrado: true });
    expect(avisoMilaCobroPO(s, [{ provider: "tangol", status: "PENDING_REVIEW", supplierReference: "TG-9" }])).toBeNull();
    expect(avisoMilaCobroPO(s, [])).toBeNull();
  });
});

describe("REQ-11541: el aviso a Mila lleva el idioma de la compra (zoefel-mila REQ-107)", () => {
  it("REQ-11541: pt, fr, de e it llegan tal cual; otro idioma cae en español", () => {
    for (const idioma of ["pt", "fr", "de", "it", "en"] as const) expect(avisoMilaCompra({ ...COMPRA, idioma })?.idioma).toBe(idioma);
    expect(avisoMilaCompra({ ...COMPRA, idioma: "zh" as never })?.idioma).toBe("es");
  });
});
