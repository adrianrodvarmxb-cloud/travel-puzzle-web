// REQ-11451: las reseñas del inicio (listRecent, «Lo que dicen los viajeros») pedían `rate >= 4` ordenadas por fecha:
// con un rango en `rate` SQLite no puede usar el índice (rate, addedAt) para el orden y leía TODAS las reseñas de
// 4 y 5 ★ (120,471 filas por ejecución, 32 veces al día; presupuesto de D1, run 49449452531). Ahora se piden por
// igualdad (5 ★ y 4 ★, cada una con su tope en el índice) más el tramo raro entre 4 y 5, y se juntan por fecha.
// npx vitest run src/reviews/home-recent.test.ts
import { describe, expect, it } from "vitest";
import { baseConMigraciones, planDe, prismaEnMemoria, type SqliteDb } from "@/lib/d1/prisma-en-memoria";
import { createReviewRepo } from "./repository";

/** 2,000 reseñas de 1 a 5 ★ (algunas con 4.5 y algunas sin texto), fechas únicas salvo un empate a propósito. */
function base(): SqliteDb {
  const d = baseConMigraciones();
  const ins = d.prepare(`INSERT INTO "Review" ("id", "tourExternalId", "reviewerName", "language", "title", "content", "rate", "addedAt", "fetchedAt")
    VALUES (?, ?, ?, 'es', NULL, ?, ?, ?, ?)`);
  const t0 = Date.UTC(2026, 0, 1);
  const rates = [5, 4, 5, 3, 4.5, 5, 1, 4, 5, 2];
  for (let id = 1; id <= 2000; id++) {
    const at = id === 1999 ? t0 + 1998 * 3_600_000 : t0 + id * 3_600_000;
    ins.run(id, (id % 40) + 1, `R${id}`, id % 7 === 0 ? null : `Muy buen tour ${id}`, rates[id % rates.length], at, t0);
  }
  return d;
}

const noDb = { prepare: () => { throw new Error("sin escrituras"); } } as never;

describe("REQ-11451: reseñas del inicio sin recorrer todas las de 4 y 5 ★", () => {
  it("REQ-11451: ninguna consulta recorre la tabla ni ordena con B-tree temporal las de 4 y 5 ★", async () => {
    const d = base();
    const { prisma, sql } = prismaEnMemoria(d);
    await createReviewRepo(prisma, noDb).listRecent(60);
    expect(sql.length).toBeGreaterThan(0);
    const planes = sql.map((q) => planDe(d, q).join(" | "));
    for (const p of planes) expect(p).not.toMatch(/^SCAN|\| SCAN/);
    // 5 ★ y 4 ★ por igualdad: el índice (rate, addedAt) da el orden y el tope corta la lectura.
    const porIgualdad = planes.filter((p) => /Review_rate_addedAt_idx \(rate=\?\)/.test(p) && !/TEMP B-TREE/.test(p));
    expect(porIgualdad.length).toBeGreaterThanOrEqual(2);
  });

  it("REQ-11451: el resultado no cambia: las mismas reseñas y en el mismo orden que la consulta anterior", async () => {
    const d = base();
    const { prisma } = prismaEnMemoria(d);
    const antes = await prisma.review.findMany({ where: { rate: { gte: 4 }, content: { not: null } }, orderBy: [{ addedAt: "desc" }, { id: "desc" }], take: 60 });
    const ahora = await createReviewRepo(prisma, noDb).listRecent(60);
    expect(antes).toHaveLength(60);
    expect(antes.some((r) => r.rate === 4.5)).toBe(true);
    expect(ahora.map((r) => [r.id, r.rate])).toEqual(antes.map((r) => [r.id, r.rate]));
  });

  it("REQ-11451: con menos reseñas que el tope devuelve todas las de 4 ★ o más con texto", async () => {
    const d = baseConMigraciones();
    const ins = d.prepare(`INSERT INTO "Review" ("id", "tourExternalId", "reviewerName", "language", "title", "content", "rate", "addedAt", "fetchedAt")
      VALUES (?, 1, 'R', 'es', NULL, ?, ?, ?, 0)`);
    ins.run(1, "a", 5, 3); ins.run(2, "b", 3, 4); ins.run(3, null, 5, 5); ins.run(4, "c", 4, 2);
    const { prisma } = prismaEnMemoria(d);
    expect((await createReviewRepo(prisma, noDb).listRecent(10)).map((r) => r.id)).toEqual([1, 4]);
  });
});
