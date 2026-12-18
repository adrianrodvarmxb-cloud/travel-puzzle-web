// REQ-11454: «Otras experiencias en la ciudad» pide solo los títulos que usa la tarjeta (idioma de la ficha, es y en), no los 6
// idiomas de cada tour (reporte de D1 del 18-12-2026, run 50304374877: TourTranslation 84 filas × 27,042 veces = 2.3 M/día).
// npx vitest run src/ficha/others-idiomas.test.ts
import { describe, expect, it, vi } from "vitest";
import { baseConMigraciones, prismaEnMemoria } from "@/lib/d1/prisma-en-memoria";

const estado = vi.hoisted(() => ({ prisma: null as unknown }));
vi.mock("@/lib/prisma", () => ({ getPrisma: () => estado.prisma }));

import { loadOtherExperiences, otherExperiencesDeps, titleLangs, type OthersDeps } from "./others";

const IDIOMAS = ["es", "en", "pt", "de", "fr", "it"];

function base() {
  const d = baseConMigraciones();
  d.prepare(`INSERT INTO "Country" ("id", "code", "iso2", "translations") VALUES (1, 'ARG', 'AR', '{}')`).run();
  d.prepare(`INSERT INTO "City" ("id", "countryId", "translations", "slug") VALUES (10, 1, '{}', 'buenos-aires')`).run();
  const tour = d.prepare(`INSERT INTO "Tour" ("id", "externalId", "providerId", "slug", "providerTitle", "priceValue", "priceCurrency", "duration", "titleImageURL",
    "categoryId", "reviewsNumber", "cityId", "countryId", "meetingPoint", "includes", "images", "isActive", "updatedAt")
    VALUES (?, ?, 'tangol', ?, 'x', 0, 'USD', '2:00', ?, 1, ?, 10, 1, '{}', '[]', '[]', 1, '2026-12-01T00:00:00.000Z')`);
  const tr = d.prepare(`INSERT INTO "TourTranslation" ("id", "tourId", "language", "title", "url") VALUES (?, ?, ?, ?, 'u')`);
  ["g1", "g2", "g3"].forEach((id, i) => {
    tour.run(id, i + 1, `slug-${id}`, `https://img/${id}.jpg`, 10 + i);
    for (const l of IDIOMAS) tr.run(`t-${id}-${l}`, id, l, `${id} ${l}`);
  });
  return d;
}

describe("REQ-11454: otras experiencias leen solo los títulos que usa la tarjeta", () => {
  it("REQ-11454: titleLangs = idioma de la ficha, es y en, sin repetir", () => {
    expect(titleLangs("fr")).toEqual(["fr", "es", "en"]);
    expect(titleLangs("es")).toEqual(["es", "en"]);
    expect(titleLangs("en")).toEqual(["en", "es"]);
  });

  it("REQ-11454: loadOtherExperiences pasa esos idiomas a la base", async () => {
    const langs: string[][] = [];
    const deps: OthersDeps = { toursInCity: async (q) => { langs.push(q.langs); return []; } };
    await loadOtherExperiences(deps, { cityId: 10, excludeId: "yo", lang: "de", includePaid: true, rates: null });
    expect(langs).toEqual([["de", "es", "en"], ["de", "es", "en"]]);
  });

  it("REQ-11454: la consulta real filtra TourTranslation por idioma y la tarjeta sale en el idioma de la ficha", async () => {
    const { prisma, sql } = prismaEnMemoria(base());
    estado.prisma = prisma;
    const rows = await (await otherExperiencesDeps()).toursInCity({ cityId: 10, excludeId: "yo", paid: false, take: 12, langs: titleLangs("fr") });
    expect(rows.map((r) => r.id)).toEqual(["g3", "g2", "g1"]);
    for (const r of rows) expect(r.translations.map((t) => t.language).sort()).toEqual(["en", "es", "fr"]);
    const trSql = sql.find((s) => /FROM `main`\.`TourTranslation`/.test(s.text));
    expect(trSql?.text).toMatch(/`language` IN/);
    const r = await loadOtherExperiences({ toursInCity: async (q) => (await otherExperiencesDeps()).toursInCity(q) }, { cityId: 10, excludeId: "yo", lang: "fr", includePaid: false, rates: null });
    expect(r.free.map((c) => c.title)).toEqual(["g3 fr", "g2 fr", "g1 fr"]);
  });
});
