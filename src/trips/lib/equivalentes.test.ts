import { describe, expect, it } from "vitest";
import { esHopOn, opcionesDeMarca, sinEquivalentes, unaTarjetaPorMarca } from "./equivalentes";

// Datos reales de producción (D1, 19-12-2026): Big Bus París (BBT-FR-M01-013, agencia Big Bus) y lo que Extime publica en París.
const BIG_BUS = "cmw1i6ny60000psp7qpewtc21";
const tootbus1 = { id: "ext-pot", agencyId: "ag-ext", hopOn: esHopOn(["Tootbus París, pase de 1 día", "Bus hop-on hop-off Tootbus por París durante un día, con comentarios en español."]) };
const tootbus2 = { id: "ext-pot2", agencyId: "ag-ext", hopOn: esHopOn(["Tootbus París, pase de 2 días", "Bus hop-on hop-off Tootbus por París durante dos días, con comentarios en español."]) };
const bigBusExtime = { id: "ext-bb1", agencyId: "ag-ext", hopOn: esHopOn(["Big Bus París, boleto de 1 día", "Bus hop-on hop-off de dos pisos por París durante un día, con comentarios grabados en español."]) };
const bigBusPar = { id: "bbt-par", agencyId: BIG_BUS, hopOn: esHopOn(["Bus turístico hop-on hop-off en París", ""]) };
const barco = { id: "barco", agencyId: "ag-ext", hopOn: esHopOn(["Crucero por el Sena", "Paseo en barco de una hora."]) };

describe("REQ-11674: «Completa tu viaje» no sugiere el mismo servicio de otro proveedor", () => {
  it("REQ-11674: en la ficha de Big Bus París salen fuera los Tootbus y el Big Bus revendido por Extime; un barco sigue", () => {
    const r = sinEquivalentes([tootbus1, tootbus2, bigBusExtime, barco], { proveedor: BIG_BUS, hopOn: true });
    expect(r.map((c) => c.id)).toEqual(["barco"]);
  });
  it("REQ-11674: es simétrico: en la ficha del Tootbus de Extime no sale el Big Bus de Big Bus; los de Extime sí", () => {
    const r = sinEquivalentes([bigBusPar, tootbus2], { proveedor: "ag-ext", hopOn: true });
    expect(r.map((c) => c.id)).toEqual(["ext-pot2"]);
  });
  it("REQ-11674: una ficha que no es hop-on hop-off (un tour a pie) sigue recibiendo el bus como complemento", () => {
    expect(sinEquivalentes([bigBusPar, tootbus1], { proveedor: "freetour", hopOn: false }).map((c) => c.id)).toEqual(["bbt-par", "ext-pot"]);
    expect(sinEquivalentes([bigBusPar], null).map((c) => c.id)).toEqual(["bbt-par"]);
  });
  it("REQ-11674: el subtipo se lee del título o del resumen en español («Hop-on Hop-off», «hop on»)", () => {
    expect(esHopOn(["Tootbus París, pase de 1 día", "Bus hop-on hop-off Tootbus"])).toBe(true);
    expect(esHopOn(["Hop On Hop Off Bus Tour", null])).toBe(true);
    expect(esHopOn(["Traslado al aeropuerto", "Shuttle compartido"])).toBe(false);
  });
});

// Datos reales de producción (D1, 21-12-2026): el transporte publicado en París y en Dubái.
const bus = (id: string, title: string, provider: string, precio: number, ciudad = "París", moneda = "EUR") => ({ id, title, provider, ciudad, precio, moneda });
const paris = [
  bus("ext-pot2", "Tootbus París, pase de 2 días", "Extime Travel", 55),
  bus("ext-bb1", "Big Bus París, boleto de 1 día", "Extime Travel", 49),
  bus("ext-pot", "Tootbus París, pase de 1 día", "Extime Travel", 49),
  bus("ext-bb2", "Big Bus París, boleto de 2 días", "Extime Travel", 58),
  bus("bbt-par", "Bus turístico hop-on hop-off en París", "Big Bus Tours", 39),
];
const dubai = bus("bbt-dxb", "Bus turístico hop-on hop-off en Dubai", "Big Bus Tours", 72, "Dubai", "USD");
const leer = (c: (typeof paris)[number]) => ({ ciudad: c.ciudad, precio: c.precio, moneda: c.moneda });

describe("REQ-11715: una tarjeta por marca de autobús turístico y ciudad", () => {
  it("REQ-11715: París queda con dos tarjetas, Tootbus y Big Bus, cada una con su opción más barata", () => {
    const r = unaTarjetaPorMarca(paris, leer);
    expect(r.map((c) => [c.id, c.title])).toEqual([["ext-pot", "Tootbus París"], ["bbt-par", "Big Bus París"]]);
  });
  it("REQ-11715: una ciudad con una sola opción y los traslados de otra marca salen intactos y en su lugar", () => {
    const traslado = bus("kw", "Traslado al aeropuerto", "Otro", 20);
    expect(unaTarjetaPorMarca([traslado, dubai, ...paris], leer).map((c) => c.id)).toEqual(["kw", "bbt-dxb", "ext-pot", "bbt-par"]);
    expect(unaTarjetaPorMarca([dubai], leer)).toEqual([dubai]);
  });
  it("REQ-11715: monedas distintas no se comparan entre sí y una tarjeta sin precio no gana", () => {
    const sin = { ...paris[2], id: "sin", precio: null as unknown as number };
    expect(unaTarjetaPorMarca([sin, paris[0]], leer)[0].id).toBe("ext-pot2");
    expect(unaTarjetaPorMarca([paris[1], { ...paris[3], moneda: "USD", precio: 1 }], leer)[0].id).toBe("ext-bb1");
  });
  it("REQ-11715: la ficha lista todas las opciones de su marca y ciudad, de la más barata a la más cara", () => {
    expect(opcionesDeMarca([dubai, ...paris], "bbt-par", leer)).toEqual({ marca: "Big Bus", opciones: [paris[4], paris[1], paris[3]] });
    expect(opcionesDeMarca(paris, "ext-pot2", leer)?.opciones.map((c) => c.id)).toEqual(["ext-pot", "ext-pot2"]);
    expect(opcionesDeMarca([dubai, ...paris], "bbt-dxb", leer)).toBeNull();
    expect(opcionesDeMarca(paris, "no-existe", leer)).toBeNull();
  });
});
