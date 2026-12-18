import { describe, expect, it } from "vitest";
import { PRECIOS_EJEMPLO, PRODUCTOS_EJEMPLO } from "./fixtures";
import { productosDeLista, salidasDelCalendario } from "./mapeo";

describe("BeMyGuest: catálogo y precios", () => {
  it("REQ-11564: mapea la lista de productos a nuestro catálogo (proveedor, id externo, título, tipo)", () => {
    const ps = productosDeLista(PRODUCTOS_EJEMPLO);
    expect(ps).toHaveLength(2);
    expect(ps[0]).toEqual({ providerId: "bemyguest", externalId: "52d1b30f-9314-432a-9ec8-406b525a4f5c", title: "Hong Kong Disneyland Park Ticket", tipo: "Attraction" });
    expect(productosDeLista({ error: "x" })).toEqual([]);
  });

  it("REQ-11564: del calendario toma solo horarios con lugares y el precio al público y neto por categoría", () => {
    const s = salidasDelCalendario(PRECIOS_EJEMPLO);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ date: "2025-08-20", startTime: "09:15", timeslotUuid: "d4e5f6a7-b8c9-0d1e-2f3a-4b5c6d7e8f9a", timezone: "Asia/Kuala_Lumpur" });
    expect(s[0].categorias.adult).toEqual({ lugares: 40, publico: 35.84, neto: 31.59, moneda: "SGD" });
    expect(s[0].categorias.child).toBeUndefined();
    expect(salidasDelCalendario({ nada: 1 })).toEqual([]);
  });
});
