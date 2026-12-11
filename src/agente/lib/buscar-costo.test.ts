import { describe, it, expect } from "vitest";
import { buscarViajes, FREETOUR, type ViajeAgente } from "./catalogo";

const v = (slug: string, o: Partial<ViajeAgente>): ViajeAgente => ({ slug, path: `/x/${slug}`, title: `Roma ${slug}`, summary: "", places: "Italia", cities: ["Roma"], kind: "tour", agencyId: null, price: "Desde MXN 900", durationDays: 1, dates: [], ...o });

describe("REQ-11218: Mila recibe primero lo con costo y al final los free tours", () => {
  it("REQ-11218: aunque el free tour coincida mejor, va después del tour de Tangol, del viaje y del tour de FREETOUR con costo", () => {
    const cat = [
      v("free", { proveedor: FREETOUR, title: "Roma Coliseo Roma centro", price: "Free tour: al final, deja al guía la propina que consideres justa" }),
      v("ftpago", { proveedor: FREETOUR, title: "Roma Coliseo" }),
      v("tg", { proveedor: "tangol", title: "Algo", summary: "roma" }),
      v("viaje", { kind: "trip", title: "Roma" }),
    ];
    const r = buscarViajes(cat, { q: "roma coliseo", proveedores: ["tangol", "propios", FREETOUR], freetour: true });
    expect(r.map((x) => x.slug)).toEqual(["tg", "viaje", "ftpago", "free"]);
  });
});
