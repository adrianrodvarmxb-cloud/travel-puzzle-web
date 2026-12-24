import { describe, expect, it } from "vitest";
import { politicaDeViaje } from "./politica-viaje";

const cancellation = { type: "moderate", tiers: [{ daysBefore: 46, refundPct: 100 }, { daysBefore: 3, refundPct: 50 }] } as never;

describe("REQ-11701: política del viaje que el cliente acepta al autorizar", () => {
  it("REQ-11701: un tour regular lleva todos sus tramos", () => {
    expect(politicaDeViaje({ id: "fch-cn-c10-001", agencyId: "ag-fch", cancellation }, "es")).toMatch(/100 %/);
  });
  it("REQ-11701: los 9 Gran Lujo no se autorizan en el carrito: el operador fija su importe de cancelación caso por caso (contrato, cl. 4.1)", () => {
    for (let n = 1; n <= 9; n++) expect(politicaDeViaje({ id: `fch-fch-l0${n}`, agencyId: "ag-fch", cancellation }, "es")).toBeNull();
  });
});
