// REQ-12470: el cron de traducciones pide las páginas de viajes por llave (con OFFSET leía ~530 filas por página, ~500 mil al día).
// npx vitest run src/traducciones/viajes-lector.test.ts
import { describe, expect, it } from "vitest";
import { lectorViajes } from "./viajes-lector";

const filas = [{ id: "a", status: "published" }, { id: "b", status: "published" }, { id: "c", status: "published" }];

describe("REQ-12470 páginas de viajes del cron de traducciones", () => {
  it("REQ-12470: la lista de ids se lee una vez y cada página pide solo sus filas por id", async () => {
    const consultas: unknown[] = [];
    let guardado: Promise<string[]> | undefined;
    const db = { trip: { findMany: async (a: { where: { id?: { in: string[] } }; select?: unknown }) => {
      consultas.push(a);
      // «c» se despublica después de armada la lista.
      return a.select ? filas.map(({ id }) => ({ id })) : filas.map((f) => (f.id === "c" ? { ...f, status: "draft" } : f)).filter((f) => a.where.id!.in.includes(f.id));
    } } } as unknown as Parameters<typeof lectorViajes>[0];
    const lector = lectorViajes(db, (load) => (guardado ??= load()));
    expect(await lector.contar()).toBe(3);
    expect((await lector.filas(0, 2)).map((f) => f.id)).toEqual(["a", "b"]);
    expect(await lector.filas(2, 2)).toEqual([]);
    expect(await lector.filas(4, 2)).toEqual([]);
    expect(consultas.filter((c) => (c as { select?: unknown }).select)).toHaveLength(1);
    expect(JSON.stringify(consultas.slice(1))).not.toMatch(/skip|take/);
    expect(consultas).toHaveLength(3); // una página fuera de la lista no consulta
  });
});
