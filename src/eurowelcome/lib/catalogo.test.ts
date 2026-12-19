import { describe, expect, it } from "vitest";
import { leerCatalogo } from "./catalogo";
import { elegirTarifa } from "./flujo";
import { ACTIVIDADES_PRODUCCION, TARIFAS_PRODUCCION } from "./fixtures";

describe("Eurowelcome · catálogo", () => {
  it("REQ-11669: convierte las actividades reales a productos y descarta las rotas", () => {
    const { productos, descartadas } = leerCatalogo(ACTIVIDADES_PRODUCCION);
    expect(productos.map((p) => p.externalId)).toEqual(["101", "102", "103", "104"]);
    expect(descartadas).toBe(1);
    expect(productos[0]).toEqual({
      externalId: "101", slug: "londres-panoramico-ew", nombre: "Londres Panorámico", formato: "excursion",
      ciudad: "Londres", pais: "Inglaterra", resumen: "Recorrido por Londres.", duracionMin: 240, dias: 0, noches: 0,
      ninos: true, accesible: false, imagen: "https://images.eurowelcome.co.uk/a.jpg", moneda: "GBP", desde: 50,
      corteHoras: 24, idiomaOperacion: "es", reservable: true,
    });
    expect(productos[1]).toMatchObject({ formato: "circuito", moneda: "EUR", dias: 8, noches: 7, ninos: false, accesible: true, imagen: null });
  });

  it("REQ-11669: solo es reservable por API lo aprobado (status 2) y sin checkout externo", () => {
    const r = Object.fromEntries(leerCatalogo(ACTIVIDADES_PRODUCCION).productos.map((p) => [p.externalId, p.reservable]));
    expect(r).toEqual({ "101": true, "102": true, "103": false, "104": false });
  });

  it("REQ-11669: una respuesta que no es catálogo no lanza", () => {
    expect(leerCatalogo({ status: "error", message: "x" })).toEqual({ productos: [], descartadas: 0 });
  });

  it("REQ-11670: lee pax_available como texto (así llega en producción) y salta las salidas sin lugares", () => {
    expect(elegirTarifa(TARIFAS_PRODUCCION, "2027-03-01")).toEqual({ date: "2027-03-08", hour: null, bandas: ["adult", "child"] });
  });
});
