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

describe("REQ-11248: si el cliente le pide a Mila un free tour, se lo da primero", () => {
  it("REQ-11248: «free tour en Roma» trae primero el free tour aunque haya 5 opciones con costo que coinciden", () => {
    const pagos = Array.from({ length: 5 }, (_, i) => v(`tg${i}`, { proveedor: "tangol", title: `Roma tour ${i}` }));
    const free = v("free", { proveedor: FREETOUR, title: "Roma centro", price: "Free tour: al final, deja al guía la propina que consideres justa" });
    const r = buscarViajes([...pagos, free], { q: "free tour en Roma", proveedores: ["tangol", FREETOUR], freetour: true });
    expect(r[0].slug).toBe("free");
    expect(r).toHaveLength(5);
  });
});
