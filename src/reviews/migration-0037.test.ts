// REQ-11127: las reseñas de 5 ★ del inicio leían 220,587 filas por ejecución (419 veces al día, 92 M filas):
// SQLite usaba Review_rate_idx con «rate >= 5» y ordenaba todo en un B-tree temporal. Con «rate = 5» y el índice
// (rate, addedAt) recorre el índice ya ordenado y se detiene en el límite. npx vitest run src/reviews/migration-0037.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { createHighlightRepo } from "./repository";
import type { PrismaClient } from "@prisma/client";

describe("REQ-11127: índice (rate, addedAt) y consulta por igualdad", () => {
  it("REQ-11127: la migración 0037 solo crea el índice, con IF NOT EXISTS (reversible con DROP INDEX)", () => {
    const sql = readFileSync("migrations/0037_review_rate_added_at.sql", "utf8").replace(/--[^\n]*/g, "").trim();
    expect(sql).toBe('CREATE INDEX IF NOT EXISTS "Review_rate_addedAt_idx" ON "Review"("rate", "addedAt");');
    const nums = readdirSync("migrations").filter((f) => /^\d{4}_.*\.sql$/.test(f)).map((f) => f.slice(0, 4));
    expect(new Set(nums).size).toBe(nums.length);
  });

  it("REQ-11127: el esquema de Prisma declara el mismo índice", () => {
    expect(readFileSync("prisma/schema.prisma", "utf8")).toMatch(/@@index\(\[rate, addedAt\]\)/);
  });

  it("REQ-11127: las reseñas de 5 ★ se piden con rate = 5 (no rango), ordenadas por fecha y con límite", async () => {
    const calls: unknown[] = [];
    const prisma = { review: { findMany: async (a: unknown) => { calls.push(a); return []; } } } as unknown as PrismaClient;
    const repo = createHighlightRepo(prisma);
    await repo.listRecentFiveStar(200);
    await repo.listFiveStarForTours([1, 2]);
    const [recientes, deTours] = calls as { where: { rate: unknown }; orderBy: unknown; take: number }[];
    for (const a of [recientes, deTours]) {
      expect(a.where.rate).toBe(5);
      expect(a.take).toBeGreaterThan(0);
    }
    expect(recientes.orderBy).toEqual({ addedAt: "desc" });
    // REQ-11394: las de una lista de tours se piden en el orden del índice (tourExternalId, rate, addedAt) y se ordenan por
    // fecha en el repositorio (mismo resultado; lo prueba src/reviews/migration-0043.test.ts con el plan real).
    expect(deTours.orderBy).toEqual([{ tourExternalId: "desc" }, { addedAt: "desc" }]);
  });
});
