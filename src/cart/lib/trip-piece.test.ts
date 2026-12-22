import { describe, expect, it } from "vitest";
import type { ServerCartLine } from "./server-store";
import { origenDelCarrito, sinLoAgregado, addonRequestText, parseTripPieceQuery, tripPieceFrom, tripPieceHref } from "./trip-piece";

const trip = {
  id: "trp_1", titleEs: "Triángulo de Oro", status: "published", cities: ["Delhi"], countries: ["in"], agencyId: "ag-exe",
  extras: [{ id: "individual", name: "Habitación individual", price: 372 }, { id: "cena", name: "Cena de gala", price: 0, required: true }],
};

describe("trip-piece (Arma tu viaje tras solicitar un viaje de agencia)", () => {
  it("REQ-11227: lee y limpia la URL; sin viaje o fecha válidos, null", () => {
    expect(parseTripPieceQuery({ viaje: "trp_1", fecha: "2027-03-05", adultos: "3", ninos: "1", folio: "sol-20270301-ab12" }))
      .toEqual({ tripId: "trp_1", date: "2027-03-05", adults: 3, children: 1, folio: "SOL-20270301-AB12" });
    expect(parseTripPieceQuery({ viaje: "trp_1", fecha: "2027-03-05", adultos: "x", folio: "<script>" })).toMatchObject({ adults: 2, children: 0, folio: null });
    expect(parseTripPieceQuery({ viaje: "trp 1", fecha: "2027-03-05" })).toBeNull();
    expect(parseTripPieceQuery({ viaje: "trp_1", fecha: "mañana" })).toBeNull();
  });

  it("REQ-11227: el enlace de la página de gracias lleva solo viaje, fecha, personas y folio", () => {
    const q = { tripId: "trp_1", date: "2027-03-05", adults: 2, children: 0, folio: "SOL-20270301-AB12" };
    expect(tripPieceHref(q)).toBe("/arma-tu-viaje?viaje=trp_1&fecha=2027-03-05&adultos=2&ninos=0&folio=SOL-20270301-AB12");
    expect(parseTripPieceQuery(Object.fromEntries(new URLSearchParams(tripPieceHref(q).split("?")[1])))).toEqual(q);
  });

  it("REQ-11227: pieza «Solicitada» con precio por confirmar y sus adicionales opcionales", () => {
    const r = tripPieceFrom(trip, { tripId: "trp_1", date: "2027-03-05", adults: 2, children: 0, folio: null })!;
    expect(r.piece).toMatchObject({ title: "Triángulo de Oro", cityName: "Delhi", country: "IN", status: "Solicitada", costLabel: "Precio por confirmar" });
    expect(r.addons.map((a) => a.id)).toEqual(["individual"]);
    expect(r.combinable).toBe(true);
  });

  it("REQ-11227 / REQ-11186: Extime no se combina; viaje no publicado, otro id o sin ciudad, null", () => {
    const q = { tripId: "trp_1", date: "2027-03-05", adults: 2, children: 0, folio: null };
    expect(tripPieceFrom({ ...trip, agencyId: "ag-ext" }, q)!.combinable).toBe(false);
    expect(tripPieceFrom({ ...trip, status: "draft" }, q)).toBeNull();
    expect(tripPieceFrom({ ...trip, id: "otro" }, q)).toBeNull();
    expect(tripPieceFrom({ ...trip, cities: [] }, q)).toBeNull();
    expect(tripPieceFrom(null, q)).toBeNull();
  });

  it("REQ-11227: mensaje para pedir el adicional con Mila, con folio si lo hay", () => {
    const a = { id: "individual", name: "Habitación individual", price: 372, perPerson: true, from: false, condition: null };
    expect(addonRequestText(a, "Triángulo de Oro", "SOL-20270301-AB12")).toBe("Hola, mi folio es SOL-20270301-AB12. Quiero agregar a mi viaje: Habitación individual.");
    expect(addonRequestText(a, "Triángulo de Oro", null)).toBe("Hola, quiero agregar a mi viaje «Triángulo de Oro»: Habitación individual.");
  });
});

describe("REQ-11723: complementos con el viaje armado desde las fichas", () => {
  const l = (o: Partial<ServerCartLine>): ServerCartLine => ({ ref: "a", date: "2027-03-05", adults: 2, children: 1, kind: "experiencia", provider: "fantastica-china", title: "Beijing", quote: false, amount: 1, currency: "USD", addedAt: "2026-12-22", ...o });
  it("REQ-11723: la primera pieza por fecha con ciudad da el destino, el día y las personas", () => {
    expect(origenDelCarrito([l({ date: "2027-04-01", city: "Xi'an" }), l({ date: "2027-03-01" }), l({ city: "Beijing", country: "CN" })]))
      .toEqual({ title: "Beijing", date: "2027-03-05", cityName: "Beijing", country: "CN", people: { adults: 2, children: 1 } });
  });
  it("REQ-11723: sin ciudad o con un proveedor no combinable, sin sugerencias", () => {
    expect(origenDelCarrito([l({})])).toBeNull();
    expect(origenDelCarrito([l({ city: "París", provider: "extime-travel" })])).toBeNull();
  });
  it("REQ-11723: lo que ya está en el carrito no se vuelve a sugerir", () => {
    const c = [{ path: "/viajes/china/tour-basico-fch-cn-c10-001" }, { path: "/viajes/china/tour-largo-fch-cn-c10-0010" }, { path: "/tours/beijing/free" }];
    expect(sinLoAgregado(c, [l({ ref: "fch-cn-c10-001" })])).toEqual([c[1], c[2]]);
    expect(sinLoAgregado(c, [])).toEqual(c);
  });
});
