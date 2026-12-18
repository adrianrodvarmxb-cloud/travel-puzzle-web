// REQ-11394: «Otras experiencias en la ciudad» (toursInCity) busca por ciudad en el índice (cityId, isActive, reviewsNumber)
// en vez de recorrer todos los tours activos (presupuesto de D1, run 48901935439: 6–7 mil filas × ~18 mil veces al día).
// npx vitest run src/ficha/others-indice.test.ts
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { baseConMigraciones, planDe, prismaEnMemoria, type SqliteDb } from "@/lib/d1/prisma-en-memoria";

const estado = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => estado.prisma }));

import { otherExperiencesDeps } from "./others";

/** Dos ciudades; la 10 con tours de pago, gratis, inactivos, sin foto https y la propia ficha; la 20 con muchos más tours. */
function base(): SqliteDb {
  const d = baseConMigraciones();
  d.prepare(`INSERT INTO "Country" ("id", "code", "iso2", "translations") VALUES (1, 'ARG', 'AR', '{}')`).run();
  d.prepare(`INSERT INTO "City" ("id", "countryId", "translations", "slug") VALUES (10, 1, '{}', 'buenos-aires'), (20, 1, '{}', 'cordoba')`).run();
  const tour = d.prepare(`INSERT INTO "Tour" ("id", "externalId", "providerId", "slug", "providerTitle", "priceValue", "priceCurrency", "duration", "titleImageURL",
    "categoryId", "reviewsNumber", "cityId", "countryId", "meetingPoint", "includes", "images", "isActive", "updatedAt")
    VALUES (?, ?, ?, ?, 'x', ?, 'USD', '2:00', ?, 1, ?, ?, 1, '{}', '[]', '[]', ?, '2026-12-01T00:00:00.000Z')`);
  const tr = d.prepare(`INSERT INTO "TourTranslation" ("id", "tourId", "language", "title", "url") VALUES (?, ?, 'es', ?, 'u')`);
  let n = 0;
  const add = (id: string, city: number, price: number, reviews: number, opts: { active?: boolean; img?: string } = {}) => {
    n++;
    tour.run(id, n, n % 2 ? "freetour" : "tangol", `slug-${id}`, price, opts.img ?? `https://img/${id}.jpg`, reviews, city, opts.active === false ? 0 : 1);
    tr.run(`t-${id}`, id, `Tour ${id}`);
  };
  add("yo", 10, 0, 999);
  add("g1", 10, 0, 50); add("g2", 10, 0, 80); add("g3", 10, 0, 10);
  add("p1", 10, 45, 70); add("p2", 10, 30, 90);
  add("inactivo", 10, 0, 500, { active: false });
  add("sin-foto", 10, 0, 400, { img: "http://img/x.jpg" });
  for (let i = 0; i < 300; i++) add(`c${i}`, 20, i % 2 ? 20 : 0, 1000 + i);
  return d;
}

async function correr(paid: boolean) {
  const d = base();
  const { prisma, sql } = prismaEnMemoria(d);
  estado.prisma = prisma;
  const rows = await (await otherExperiencesDeps()).toursInCity({ cityId: 10, excludeId: "yo", paid, take: 12, langs: ["es", "en"] });
  const consulta = sql.find((s) => /FROM `main`\.`Tour` WHERE/.test(s.text));
  if (!consulta) throw new Error("no corrió la consulta de Tour");
  return { rows, plan: planDe(d, consulta) };
}

describe("REQ-11394: toursInCity busca por ciudad (índice cityId, isActive, reviewsNumber)", () => {
  it("REQ-11394: la migración 0043 solo crea los dos índices, con IF NOT EXISTS (reversible con DROP INDEX)", () => {
    const sql = readFileSync("migrations/0043_indices_ciudad_y_resenas.sql", "utf8").replace(/--[^\n]*/g, "").trim().split(/\n+/);
    expect(sql).toEqual([
      'CREATE INDEX IF NOT EXISTS "Tour_cityId_isActive_reviewsNumber_idx" ON "Tour"("cityId", "isActive", "reviewsNumber");',
      'CREATE INDEX IF NOT EXISTS "Review_tourExternalId_rate_addedAt_idx" ON "Review"("tourExternalId", "rate", "addedAt");',
    ]);
  });

  it("REQ-11394: el esquema de Prisma declara los mismos índices", () => {
    const schema = readFileSync("prisma/schema.prisma", "utf8");
    expect(schema).toMatch(/@@index\(\[cityId, isActive, reviewsNumber\]\)/);
    expect(schema).toMatch(/@@index\(\[tourExternalId, rate, addedAt\]\)/);
  });

  it("REQ-11394: el plan BUSCA por (cityId, isActive) en el índice nuevo, ya ordenado (sin B-tree temporal ni recorrer los activos)", async () => {
    for (const paid of [false, true]) {
      const { plan } = await correr(paid);
      expect(plan.some((p) => /^SEARCH (main\.)?Tour USING INDEX Tour_cityId_isActive_reviewsNumber_idx \(cityId=\? AND isActive=\?\)/.test(p))).toBe(true);
      expect(plan.join(" | ")).not.toMatch(/Tour_isActive_reviewsNumber_idx|TEMP B-TREE|^SCAN/);
    }
  });

  it("REQ-11394: el resultado no cambia: tours activos de la ciudad, con foto https, sin la propia ficha, más reseñados primero", async () => {
    const gratis = await correr(false);
    expect(gratis.rows.map((r) => r.id)).toEqual(["g2", "g1", "g3"]);
    expect(gratis.rows[0]).toMatchObject({ slug: "slug-g2", priceValue: 0, reviewsNumber: 80, city: { slug: "buenos-aires" }, country: { iso2: "AR" }, translations: [{ language: "es", title: "Tour g2" }] });
    const pago = await correr(true);
    expect(pago.rows.map((r) => [r.id, r.priceValue])).toEqual([["p2", 30], ["p1", 45]]);
  });
});
