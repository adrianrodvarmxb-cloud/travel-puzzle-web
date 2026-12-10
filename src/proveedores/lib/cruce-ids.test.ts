import { describe, it, expect } from "vitest";
import { cruceIds, type ProveedorIds } from "./cruce-ids";
import { DIRECTORIO_APROBADO } from "./directorio";

// REQ-11185: foto de producción (D1, 10-12-2026, solo lectura): los 9 proveedores publicados y sus ids.
const PRODUCCION: ProveedorIds[] = [
  { id: "freetour", agencyId: null },
  { id: "tangol", agencyId: null },
  { id: "big-bus-tours", agencyId: "cmw1i6ny60000psp7qpewtc21" },
  { id: "destino-colombia", agencyId: "ag-dco" },
  { id: "exotic-escapes", agencyId: "ag-exe" },
  { id: "extime-travel", agencyId: "ag-ext" },
  { id: "fantastica-china", agencyId: "ag-fch" },
  { id: "inca-world-peru", agencyId: "ag-iwp" },
  { id: "turismo-asiatico", agencyId: "ag-tas" },
];
const TOURS = ["freetour", "tangol"];
const VIAJES = ["cmw1i6ny60000psp7qpewtc21", "ag-dco", "ag-exe", "ag-ext", "ag-fch", "ag-iwp", "ag-tas"];

describe("REQ-11185: cada producto llega a su proveedor del directorio", () => {
  it("REQ-11185: hoy en producción los 9 proveedores publicados cruzan sin problemas", () => {
    expect(cruceIds({ proveedores: PRODUCCION, tourProviders: TOURS, tripAgencies: VIAJES })).toEqual([]);
  });

  it("REQ-11185: cada proveedor publicado tiene un id propio y distinto (ninguno usa el de FREETOUR)", () => {
    const ids = PRODUCCION.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of PRODUCCION.filter((x) => x.id !== "freetour")) expect(p.id).not.toBe("freetour");
    // Los del directorio en el repo coinciden con los de la base (salvo FREETOUR, que se da de alta aparte).
    const repo = new Set(DIRECTORIO_APROBADO.map((p) => p.id));
    for (const p of PRODUCCION.filter((x) => x.id !== "freetour")) expect(repo.has(p.id), p.id).toBe(true);
  });

  it("REQ-11185: un tour de un proveedor que no está en el directorio (p. ej. Hotelbeds antes de su alta) se detecta", () => {
    expect(cruceIds({ proveedores: PRODUCCION, tourProviders: [...TOURS, "hotelbeds"], tripAgencies: VIAJES }))
      .toEqual([{ tipo: "tour-sin-proveedor", providerId: "hotelbeds" }]);
    // Con su alta en el directorio, cruza.
    expect(cruceIds({ proveedores: [...PRODUCCION, { id: "hotelbeds", agencyId: null }], tourProviders: [...TOURS, "hotelbeds"], tripAgencies: VIAJES })).toEqual([]);
  });

  it("REQ-11185: un tour sin proveedor (vacío o nulo) se detecta", () => {
    expect(cruceIds({ proveedores: PRODUCCION, tourProviders: [...TOURS, "", null], tripAgencies: VIAJES }).map((p) => p.tipo))
      .toEqual(["tour-sin-proveedor", "tour-sin-proveedor"]);
  });

  it("REQ-11185: un viaje cuya agencia no está ligada a ningún proveedor se detecta (p. ej. 'ag-bbt' en vez del id real de Big Bus)", () => {
    expect(cruceIds({ proveedores: PRODUCCION, tourProviders: TOURS, tripAgencies: [...VIAJES, "ag-bbt"] }))
      .toEqual([{ tipo: "viaje-sin-proveedor", agencyId: "ag-bbt" }]);
  });

  it("REQ-11185: una agencia ligada a dos proveedores se detecta", () => {
    const dup = [...PRODUCCION, { id: "extime-copia", agencyId: "ag-ext" }];
    expect(cruceIds({ proveedores: dup, tourProviders: TOURS, tripAgencies: VIAJES }))
      .toEqual([{ tipo: "agencia-en-dos-proveedores", agencyId: "ag-ext", proveedores: ["extime-travel", "extime-copia"] }]);
  });
});
