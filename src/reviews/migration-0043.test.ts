// REQ-11394: las frases de 5 ★ de una lista de tours (listFiveStarForTours) buscan por tour en el índice
// (tourExternalId, rate, addedAt) en vez de recorrer todas las reseñas de 5 ★ (presupuesto de D1, run 48901935439:
// 78–120 mil filas por ejecución). npx vitest run src/reviews/migration-0043.test.ts
import { describe, expect, it } from "vitest";
import { baseConMigraciones, planDe, prismaEnMemoria, type SqliteDb } from "@/lib/d1/prisma-en-memoria";
import { createHighlightRepo, FIVE_STAR_FOR_TOURS_LIMIT } from "./repository";

/** 60 tours con reseñas de 1 a 5 ★ (algunas sin texto) y fechas distintas; el tour 7 con muchas para pasar del límite. */
function base(): SqliteDb {
  const d = baseConMigraciones();
  const ins = d.prepare(`INSERT INTO "Review" ("id", "tourExternalId", "reviewerName", "language", "title", "content", "rate", "addedAt", "fetchedAt")
    VALUES (?, ?, ?, 'es', NULL, ?, ?, ?, ?)`);
  let id = 0;
  const t0 = Date.UTC(2026, 0, 1);
  for (let tour = 1; tour <= 60; tour++) {
    const n = tour === 7 ? 700 : 12;
    for (let i = 0; i < n; i++) {
      id++;
      // Fechas en milisegundos (como las guarda el adaptador de D1 de Prisma), únicas salvo un empate a propósito.
      const at = id === 1302 ? t0 + 1301 * 3_600_000 : t0 + id * 3_600_000;
      ins.run(id, tour, `R${id}`, i % 5 === 4 ? null : `Muy buen tour ${id}`, i % 3 === 2 ? 4 : 5, at, t0);
    }
  }
  return d;
}

const ids = Array.from({ length: 50 }, (_, i) => i + 3); // 3..52, como la lista de /tours (máx. 50)

describe("REQ-11394: listFiveStarForTours busca por tour (índice tourExternalId, rate, addedAt)", () => {
  it("REQ-11394: el plan BUSCA por (tourExternalId, rate) en el índice nuevo, sin B-tree temporal ni recorrer las de 5 ★", async () => {
    const d = base();
    const { prisma, sql } = prismaEnMemoria(d);
    await createHighlightRepo(prisma).listFiveStarForTours(ids);
    const plan = planDe(d, sql[sql.length - 1]);
    expect(plan.some((p) => /^SEARCH (main\.)?Review USING INDEX Review_tourExternalId_rate_addedAt_idx \(tourExternalId=\? AND rate=\?\)/.test(p))).toBe(true);
    expect(plan.join(" | ")).not.toMatch(/Review_rate_addedAt_idx|Review_rate_idx|TEMP B-TREE|^SCAN/);
  });

  it("REQ-11394: el resultado no cambia: las mismas reseñas, en el mismo orden, que la consulta anterior (5 ★ con texto, más recientes, tope)", async () => {
    const d = base();
    const { prisma } = prismaEnMemoria(d);
    const select = { id: true, tourExternalId: true, reviewerName: true, language: true, title: true, content: true, rate: true, addedAt: true } as const;
    // La consulta tal como estaba antes de REQ-11394 (orden por fecha y tope en SQL).
    const antes = await prisma.review.findMany({ where: { rate: 5, content: { not: null }, tourExternalId: { in: ids } }, orderBy: { addedAt: "desc" }, take: 500, select });
    const ahora = await createHighlightRepo(prisma).listFiveStarForTours(ids);
    expect(antes.length).toBe(500);
    expect(antes.slice(0, 60).map((r) => r.id)).toEqual(expect.arrayContaining([1301, 1302])); // empate de fecha incluido
    expect(ahora).toEqual(antes);
    expect(FIVE_STAR_FOR_TOURS_LIMIT).toBe(500);
  });

  it("REQ-11394: sin tours no consulta y con más de 50 usa solo los primeros 50", async () => {
    const d = base();
    const { prisma, sql } = prismaEnMemoria(d);
    expect(await createHighlightRepo(prisma).listFiveStarForTours([])).toEqual([]);
    expect(sql).toHaveLength(0);
    await createHighlightRepo(prisma).listFiveStarForTours(Array.from({ length: 80 }, (_, i) => i + 1));
    expect(sql[0].args.filter((a) => typeof a === "number" && a >= 1 && a <= 80).length).toBeGreaterThanOrEqual(50);
    expect(sql[0].text.match(/\?/g)!.length).toBeLessThanOrEqual(100); // D1: máx. 100 parámetros
  });
});
