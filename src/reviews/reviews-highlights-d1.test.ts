// REQ-11241: las frases destacadas no recorren todas las reseñas de 5 ★ (lecturas de D1 en rojo, 10-12-2026).
import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createHighlightRepo, aTourReview } from "./repository";

describe("REQ-11241: frases destacadas por el índice del tour", () => {
  it("REQ-11241: la consulta usa «+rate = 5» y el IN de los tours, con parámetros y límite", async () => {
    const calls: { sql: string; params: unknown[] }[] = [];
    const prisma = { $queryRawUnsafe: async (sql: string, ...params: unknown[]) => { calls.push({ sql, params }); return [
      { id: 9, tourExternalId: 1, reviewerName: "Ana", language: "Spanish", title: null, content: "Genial", rate: 5, addedAt: "2026-09-02T19:07:36.000+00:00" },
    ]; } } as unknown as PrismaClient;
    const out = await createHighlightRepo(prisma).listFiveStarForTours([1, 2, 2.5, 3]);
    expect(calls).toHaveLength(1);
    expect(calls[0].sql.replace(/\s+/g, " ")).toContain('WHERE +"rate" = 5 AND "content" IS NOT NULL AND "tourExternalId" IN (?, ?, ?) ORDER BY "addedAt" DESC LIMIT 500');
    expect(calls[0].params).toEqual([1, 2, 3]);
    expect(out[0]).toEqual({ id: 9, tourExternalId: 1, reviewerName: "Ana", language: "Spanish", title: null, content: "Genial", rate: 5, addedAt: new Date("2026-09-02T19:07:36.000Z") });
  });
  it("REQ-11241: sin tours no consulta; máximo 50", async () => {
    let n = 0; let p: unknown[] = [];
    const prisma = { $queryRawUnsafe: async (_s: string, ...params: unknown[]) => { n++; p = params; return []; } } as unknown as PrismaClient;
    expect(await createHighlightRepo(prisma).listFiveStarForTours([])).toEqual([]);
    expect(n).toBe(0);
    await createHighlightRepo(prisma).listFiveStarForTours(Array.from({ length: 80 }, (_, i) => i + 1));
    expect(p).toHaveLength(50);
  });
  it("REQ-11241: aTourReview convierte la fila cruda", () => {
    expect(aTourReview({ id: "3", tourExternalId: "4", reviewerName: null, language: "en", title: "t", content: null, rate: "5", addedAt: "2026-01-01T00:00:00Z" }).addedAt.toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });
});
