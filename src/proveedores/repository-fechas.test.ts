import { describe, expect, it } from "vitest";
import { dbDePrisma } from "./repository";
import { siguienteAccion } from "./lib/seguimiento";

describe("dbDePrisma", () => {
  it("REQ-10670: las fechas que el adaptador D1 de Prisma entrega como Date vuelven como texto ISO (19-12 «a2.slice is not a function»)", async () => {
    const prisma = {
      $queryRawUnsafe: async () => [{ id: "p1", etapa: "contactado", ultimoNuestro: new Date("2026-12-10T15:00:00.000Z"), recordatorios: 0, n: 3 }],
      $executeRawUnsafe: async () => 0,
    };
    const [fila] = await dbDePrisma(prisma as never).all<{ ultimoNuestro: string; n: number }>("SELECT 1");
    expect(fila.ultimoNuestro).toBe("2026-12-10T15:00:00.000Z");
    expect(fila.n).toBe(3);
    expect(() => siguienteAccion(fila as never, "2026-12-19T14:05:00.000Z")).not.toThrow();
  });
});
