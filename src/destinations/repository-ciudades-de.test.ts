import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { createDestinationsRepo, type D1Read } from "./repository";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };

/** D1 en memoria con TODAS las migraciones (mismos índices que producción). */
function base() {
  const d = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) d.exec(readFileSync(`migrations/${f}`, "utf8"));
  const pais = d.prepare(`INSERT INTO "Country" ("id", "code", "iso2", "translations") VALUES (?, ?, ?, ?)`);
  pais.run(1, "MEX", "MX", "{}");
  pais.run(2, "ENG", "GB", "{}");
  pais.run(3, "SCT", null, "{}"); // REQ-1264: Escocia cuelga de GB sin ISO-2 propio
  pais.run(4, "PER", "PE", "{}");
  for (let i = 5; i < 60; i++) pais.run(i, `X${i}`, null, "{}");
  const ciudad = d.prepare(`INSERT INTO "City" ("id", "countryId", "translations", "slug", "guide") VALUES (?, ?, ?, ?, ?)`);
  ciudad.run(10, 1, JSON.stringify({ es: "Ciudad de México" }), "ciudad-de-mexico", "guía larga ".repeat(500));
  ciudad.run(11, 1, JSON.stringify({ es: "Oaxaca" }), null, null); // sin slug: no cuenta
  ciudad.run(20, 2, JSON.stringify({ es: "Londres" }), "londres", null);
  ciudad.run(30, 3, JSON.stringify({ es: "Edimburgo" }), "edimburgo", null);
  ciudad.run(40, 4, JSON.stringify({ es: "Cusco" }), "cusco", null);
  for (let i = 100; i < 2400; i++) ciudad.run(i, 4, "{}", `pe-${i}`, null);
  return d;
}

/** Adaptador D1 sobre node:sqlite que guarda el SQL que corre. */
function d1(d: Db): D1Read & { sql: string[] } {
  const sql: string[] = [];
  return { sql, prepare: (s: string) => ({ bind: (...v: unknown[]) => ({ all: async () => { sql.push(s); return { results: d.prepare(s).all(...v) }; } }) }) };
}
const repo = (db: D1Read) => createDestinationsRepo(db, { cityName: () => "", tripImage: (k) => k, tripPrice: () => null });

describe("REQ-11310: ciudades de un viaje propio (middleware) sin recorrer toda la tabla City", () => {
  it("REQ-11310: mismas ciudades que antes (con slug, del país pedido, GB incluye Escocia)", async () => {
    const db = d1(base());
    const mx = await repo(db).citiesOf(["mx"]);
    expect(mx).toEqual([{ id: 10, countryId: 1, translations: { es: "Ciudad de México" }, slug: "ciudad-de-mexico", iso2: "MX" }]);
    const gb = await repo(db).citiesOf(["GB"]);
    expect(gb.map((c) => [c.slug, c.iso2]).sort()).toEqual([["edimburgo", "GB"], ["londres", "GB"]]);
    expect(await repo(db).citiesOf([])).toEqual([]);
  });

  it("REQ-11310: no lee la guía ni columnas que el middleware no usa", async () => {
    const db = d1(base());
    await repo(db).citiesOf(["MX"]);
    expect(db.sql[0]).not.toMatch(/"guide"|"guideUpdatedAt"|"indexableSince"|"failingSince"/);
  });

  it("REQ-11310: el plan recorre Country (tabla chica) y BUSCA en City por índice (countryId, slug), no la recorre", async () => {
    const d = base();
    const db = d1(d);
    await repo(db).citiesOf(["MX", "GB"]);
    const plan = d.prepare(`EXPLAIN QUERY PLAN ${db.sql[0]}`).all("MX", "GB").map((r) => String(r.detail));
    expect(plan.some((p) => /^SEARCH c USING (COVERING )?INDEX City_countryId_slug_key \(countryId=\?/.test(p))).toBe(true);
    expect(plan.some((p) => /^SCAN c\b/.test(p))).toBe(false);
  });
});
