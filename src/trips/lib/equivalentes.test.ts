import { describe, expect, it } from "vitest";
import { esHopOn, sinEquivalentes } from "./equivalentes";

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
