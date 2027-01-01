import { describe, expect, it } from "vitest";
import { ordenarDias, itinerario, type Pieza } from "./view";

const ficha = (extra: object = {}) => ({
  provider: "agency", city: { slug: "tokio", name: "Tokio" }, country: { code: "JP", name: "Japón" },
  gallery: [{ url: "https://x/foto.jpg", alt: null }], includes: ["Guía"], whatToBring: [], meeting: { kind: "exact" as const, lat: 1, lng: 2, title: "Estación" },
  facts: { durationMinutes: 120, languages: [] }, cancellation: null, options: [], operator: "Operador X", ...extra,
});
const pieza = (p: Partial<Pieza> = {}): Pieza => ({ ref: "SOL-AAAA", titulo: "Tour", opcion: null, fecha: "2027-01-02", fechaFin: null, hora: "09:00", estado: "confirmada", hotel: null, proveedor: null, operador: null, ficha: ficha(), avisos: [], ...p });

describe("itinerario", () => {
  it("REQ-12279: agrupa por día en orden y deja la hora, el punto y el mapa", () => {
    const d = itinerario([pieza({ ref: "B", fecha: "2027-01-03" }), pieza({ ref: "C", hora: "15:00" }), pieza({ ref: "A" })], "es");
    expect(d.map((x) => [x.fecha, x.piezas.map((p) => p.ref)])).toEqual([["2027-01-02", ["A", "C"]], ["2027-01-03", ["B"]]]);
    expect(d[0].piezas[0]).toMatchObject({ punto: "Estación", mapa: "https://www.google.com/maps/search/?api=1&query=1%2C2", incluye: ["Guía"] });
  });
  it("REQ-12279: una cancelada se ve cancelada y sin mapa ni foto", () => {
    const [d] = itinerario([pieza({ estado: "cancelada" })], "es");
    expect(d.piezas[0]).toMatchObject({ estado: "cancelada", foto: null, mapa: null });
  });
  it("REQ-12280: sin permiso escrito de contenido no sale la foto del proveedor", () => {
    for (const proveedor of ["ag-exe", "ag-ext", "ag-tas", "sin-alta"]) expect(itinerario([pieza({ proveedor })], "es")[0].piezas[0].foto).toBeNull();
    expect(itinerario([pieza({ proveedor: null })], "es")[0].piezas[0].foto).toBe("https://x/foto.jpg");
  });
  it("REQ-12280: crédito donde el proveedor lo pide", () => {
    expect(itinerario([pieza({ proveedor: "ag-fch" })], "es")[0].piezas[0].credito).toBe("Foto: Fantástica China");
    expect(itinerario([pieza({ proveedor: "tangol" })], "es")[0].piezas[0].credito).toBeNull();
  });
  it("REQ-12280: REQ-12531: el operador va discreto como «Operado por» y el guía de free tour sin nombrar la plataforma", () => {
    expect(itinerario([pieza({ proveedor: "tangol" })], "es")[0].piezas[0].operador).toBe("Operado por Operador X");
    const [d] = itinerario([pieza({ proveedor: "freetour", operador: "Guía Ana", ficha: ficha({ operator: null }) })], "es");
    expect(d.piezas[0].operador).toBe("Operado por Guía Ana");
    expect(JSON.stringify(d)).not.toMatch(/freetour/i);
  });
});

describe("catálogo", () => {
  it("REQ-12283: una compra de un proveedor nuevo aparece en el itinerario, sin foto mientras no haya permiso", () => {
    const [d] = itinerario([{ ref: "SOL-1", titulo: "Nuevo", opcion: null, fecha: "2027-01-02", fechaFin: null, hora: null, estado: "confirmada", hotel: null, proveedor: "proveedor-nuevo", operador: null, ficha: null, avisos: [] }], "es");
    expect(d.piezas[0]).toMatchObject({ titulo: "Nuevo", foto: null });
  });
});

// REQ-12281
describe("UX del itinerario", () => {
  const d = (fecha: string, fechaFin: string | null = null) => ({ fecha, piezas: [{ fechaFin }] }) as never;
  it("REQ-12281: los días ya pasados van al final; un viaje de varios días sigue arriba", () => {
    const orden = ordenarDias([d("2027-03-01"), d("2027-03-05", "2027-03-12"), d("2027-03-11")], "2027-03-11").map((x) => x.fecha);
    expect(orden).toEqual(["2027-03-05", "2027-03-11", "2027-03-01"]);
  });
  it("REQ-12280: el crédito de la foto va en el idioma del viajero", () => {
    expect(itinerario([pieza({ proveedor: "ag-fch" })], "en")[0].piezas[0].credito).toBe("Photo: Fantástica China");
  });
});

describe("itinerario premium: acciones de cada actividad", () => {
  it("REQ-12502: con cambio de fecha del operador se avisa y no se ofrece el calendario viejo", () => {
    const [d] = itinerario([pieza({ cambio: "2027-09-09" })], "es");
    expect(d.piezas[0]).toMatchObject({ cambio: "2027-09-09", calendario: null });
  });
  it("REQ-12530 REQ-12496 REQ-12497 REQ-12498: confirmada lleva calendario y comprobante", () => {
    const [d] = itinerario([pieza({ proveedor: "tangol", voucher: "/mi-cuenta/reservas/SOL-AAAA/voucher" })], "es");
    expect(d.piezas[0].calendario?.google).toContain("calendar.google.com");
    expect(d.piezas[0].voucher).toBe("/mi-cuenta/reservas/SOL-AAAA/voucher");
  });
  it("REQ-12530: cancelada o por confirmar no lleva calendario; cancelada tampoco comprobante", () => {
    for (const estado of ["cancelada", "pendiente"] as const) expect(itinerario([pieza({ estado, proveedor: "tangol" })], "es")[0].piezas[0]).toMatchObject({ calendario: null });
    expect(itinerario([pieza({ estado: "cancelada", voucher: "/x" })], "es")[0].piezas[0].voucher).toBeNull();
  });
  it("REQ-12531: ningún proveedor deja teléfono, correo ni enlace en el itinerario", () => {
    for (const proveedor of ["tangol", "freetour", "fantastica-china", "proveedor-nuevo"]) {
      const sucio = "Operador X, tel. +54 9 11 4991-4035, ayuda@operador.com, www.operador.com";
      const [d] = itinerario([pieza({ proveedor, avisos: [sucio], extras: sucio, ficha: ficha({ includes: [sucio] }) })], "es");
      const { operador, ...resto } = d.piezas[0];
      expect(operador).toBe("Operado por Operador X");
      expect(JSON.stringify({ ...resto, calendario: null, mapa: null })).not.toMatch(/4991|@|www\.|Operador X/);
    }
  });
});
