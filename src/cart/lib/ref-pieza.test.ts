import { describe, expect, it } from "vitest";
import { leerRefPieza, refDePieza, viajeDePieza } from "./ref-pieza";

const A = {
  lineas: [
    { itemId: "raj8|2027-03-10", opera: "Exotic Escapes", providerId: "exotic-escapes", fecha: "2027-03-10", montoMxn: 48500, politica: "Sin cargo hasta 30 días antes" },
    { itemId: "tangol-1234|2027-03-12", opera: "Tangol", providerId: "tangol", fecha: "2027-03-12", montoMxn: 1890.5, politica: "Gratis hasta 24 h antes" },
  ],
  servicios: { "raj8|2027-03-10": "Rajastán 8 días", "tangol-1234|2027-03-12": "City tour Jaipur" },
  personas: { "raj8|2027-03-10": { adults: 2, children: 1 }, "tangol-1234|2027-03-12": { adults: 2, children: 0 } },
};

describe("referencia de una pieza del carrito ante el prestador", () => {
  it("REQ-11701: la referencia es el folio del viaje más el número de la pieza, y se lee de vuelta", () => {
    expect(refDePieza("TPV-20261221-9F3A1C2B", 2)).toBe("TPV-20261221-9F3A1C2B-2");
    expect(leerRefPieza("TPV-20261221-9F3A1C2B-2")).toEqual({ folio: "TPV-20261221-9F3A1C2B", n: 2 });
    expect(leerRefPieza("tp-tpv-20261221-9f3a1c2b-2")).toEqual({ folio: "TPV-20261221-9F3A1C2B", n: 2 }); // como llega en el folio del enlace
  });

  it("REQ-11701: el folio de una reserva normal nunca se toma por una pieza del carrito", () => {
    for (const r of ["SOL-20261211-ABCD", "SOL-20261211-1234", "TPV-20261221-9F3A1C2B", "TPV-20261221-9F3A1C2B-0", ""]) expect(leerRefPieza(r)).toBeNull();
  });

  it("REQ-11701: lo que se le pide al prestador sale de lo autorizado (servicio, fecha y personas), sin inventar el nombre", () => {
    const p = viajeDePieza("TPV-20261221-9F3A1C2B-1", A)!;
    expect(p.linea.providerId).toBe("exotic-escapes");
    expect(p.viaje).toMatchObject({ ref: "TPV-20261221-9F3A1C2B-1", tripTitle: "Rajastán 8 días", date: "2027-03-10", adults: 2, children: 1, infants: 0, firstName: "", lastName: "" });
  });

  it("REQ-11701: sin la pieza o sin sus personas guardadas no hay nada que pedir", () => {
    expect(viajeDePieza("TPV-20261221-9F3A1C2B-3", A)).toBeNull();
    expect(viajeDePieza("TPV-20261221-9F3A1C2B-1", { ...A, personas: undefined })).toBeNull();
  });
});
