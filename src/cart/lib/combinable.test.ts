import { describe, it, expect } from "vitest";
import { AVISO_NO_COMBINABLE, REGLAS_CARRITO, esCombinable, motivoNoCombinable } from "./combinable";

// REQ-11186: los 9 proveedores publicados (directorio de producción, 10-12-2026) y su Agency.id cuando lo tienen.
const PUBLICADOS: [string, string | null][] = [
  ["freetour", null], ["tangol", null], ["big-bus-tours", "cmw1i6ny60000psp7qpewtc21"], ["destino-colombia", "ag-dco"],
  ["exotic-escapes", "ag-exe"], ["extime-travel", "ag-ext"], ["fantastica-china", "ag-fch"], ["inca-world-peru", "ag-iwp"],
  ["turismo-asiatico", "ag-tas"],
];

describe("REQ-11186: regla de carrito por proveedor (Extime no se combina; cláusula 1.7)", () => {
  it("REQ-11186: cruce con todos los proveedores publicados: solo Extime es no combinable, por su id del directorio y por su Agency.id", () => {
    for (const [id, agency] of PUBLICADOS) {
      const esperado = id !== "extime-travel";
      expect(esCombinable(id), id).toBe(esperado);
      if (agency) expect(esCombinable(agency), agency).toBe(esperado);
    }
    // Cada regla apunta a un proveedor publicado y a su Agency.id real.
    for (const r of REGLAS_CARRITO) {
      const p = PUBLICADOS.find(([id]) => id === r.proveedor);
      expect(p, r.proveedor).toBeTruthy();
      for (const a of r.agencyIds) expect(a).toBe(p![1]);
      expect(r.fuente).toMatch(/cláusula/);
    }
  });

  it("REQ-11186: un proveedor nuevo sin regla se combina (no hay bandera global)", () => {
    expect(esCombinable("hotelbeds")).toBe(true);
    expect(motivoNoCombinable(["tangol", "exotic-escapes"], "hotelbeds")).toBeNull();
  });

  it("REQ-11186: Extime no entra a un carrito con otro proveedor, ni otro proveedor a uno con Extime", () => {
    for (const [id] of PUBLICADOS.filter(([x]) => x !== "extime-travel")) {
      expect(motivoNoCombinable([id], "extime-travel"), id).toBe(AVISO_NO_COMBINABLE);
      expect(motivoNoCombinable(["extime-travel"], id), id).toBe(AVISO_NO_COMBINABLE);
    }
    expect(motivoNoCombinable(["ag-ext"], "tangol")).toBe(AVISO_NO_COMBINABLE);
  });

  it("REQ-11186: varias piezas de Extime sí van juntas, y un carrito vacío acepta a Extime", () => {
    expect(motivoNoCombinable(["extime-travel", "ag-ext"], "extime-travel")).toBeNull();
    expect(motivoNoCombinable([], "extime-travel")).toBeNull();
  });

  it("REQ-11186: el aviso no nombra al proveedor ni la cláusula", () => {
    expect(AVISO_NO_COMBINABLE).not.toMatch(/extime|cláusula|acuerdo/i);
  });
});

describe("REQ-11660: de entrada, una sola experiencia de Extime por carrito (Adri 18-12; acuerdo v6 cl. 1.7, ley francesa)", () => {
  it("REQ-11660: Extime admite 1 pieza; la segunda se rechaza con aviso en el idioma del viajero", async () => {
    const { motivoCarrito } = await import("./combinable");
    expect(motivoCarrito([], "extime-travel", "es")).toBeNull();
    expect(motivoCarrito(["extime-travel"], "extime-travel", "es")).toMatch(/una sola experiencia/);
    expect(motivoCarrito(["ag-ext"], "extime-travel", "en")).toMatch(/only one experience/i);
    for (const l of ["es", "en", "pt", "fr", "it", "de"]) {
      const t = motivoCarrito(["extime-travel"], "ag-ext", l);
      expect(t, l).toBeTruthy();
      expect(t, l).not.toMatch(/extime|cláusula|acuerdo|clause/i);
    }
  });
  it("REQ-11660: los demás proveedores no tienen tope (no es bandera global) y la regla de no combinar sigue, ya traducida", async () => {
    const { motivoCarrito, REGLAS_CARRITO: R } = await import("./combinable");
    expect(motivoCarrito(["tangol", "tangol"], "tangol", "es")).toBeNull();
    expect(motivoCarrito(["tangol"], "extime-travel", "es")).toBe(AVISO_NO_COMBINABLE);
    expect(motivoCarrito(["tangol"], "extime-travel", "en")).toMatch(/booked separately/);
    expect(R.find((r) => r.proveedor === "extime-travel")?.maxPiezas).toBe(1);
    expect(R.find((r) => r.proveedor === "extime-travel")?.fuente).toMatch(/v6|1\.7/);
  });
});

// REQ-11727: el aviso no promete un pago que «Arma tu viaje» no tiene; dice cómo reservar la pieza.
describe("REQ-11727: el aviso del carrito manda a reservar desde la página de la experiencia", () => {
  it("REQ-11727: en los 6 idiomas, sin «termina y paga», y el aviso cambia de idioma", async () => {
    const { motivoCarrito } = await import("./combinable");
    for (const existentes of [["tangol"], ["extime-travel"]]) {
      const textos = ["es", "en", "pt", "fr", "it", "de"].map((l) => motivoCarrito(existentes, "extime-travel", l)!);
      expect(new Set(textos).size).toBe(6);
      for (const t of textos) expect(t).not.toMatch(/termina y paga|finish and pay|conclua e pague|terminez et payez|completa e paga|schließen sie/i);
      expect(textos[0]).toMatch(/directamente desde su página/);
    }
  });
});
