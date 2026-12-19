import { describe, expect, it } from "vitest";
import { siguienteAccion } from "./seguimiento";

describe("siguienteAccion con filas del adaptador D1", () => {
  it("REQ-10670: acepta fechas como Date (así las entrega Prisma D1) sin romper el resumen diario (19-12 «a2.slice is not a function»)", () => {
    const fila = { etapa: "contactado", ultimoNuestro: new Date("2026-12-10T15:00:00.000Z"), recordatorios: 0 };
    expect(() => siguienteAccion(fila as never, "2026-12-19T14:05:00.000Z")).not.toThrow();
    expect(siguienteAccion(fila as never, "2026-12-19T14:05:00.000Z")).toBe("recordatorio");
    expect(siguienteAccion({ ...fila, ultimoNuestro: "2026-12-10T15:00:00.000Z" } as never, "2026-12-19T14:05:00.000Z")).toBe("recordatorio");
  });
});
