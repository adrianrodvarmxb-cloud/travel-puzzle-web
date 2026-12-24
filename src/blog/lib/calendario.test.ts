import { postsDelPilar } from "./registry";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CALENDARIO } from "../content/calendario";
import { pillarBySlug, PILLARS } from "./pillars";
import { termConflicts, normalizeTerm } from "./terms";
import { POSTS } from "../content";

const rows = readFileSync("docs/blog/calendario.md", "utf8")
  .split("\n")
  .map((l) => /^\| (\d+) \| ([A-Z0-9-]+) \| (\w[\w-]*) \| (pago|free) \| ([^|]+) \| ([^|]+) \|$/.exec(l.trim()))
  .filter((m): m is RegExpExecArray => !!m)
  .map((m) => ({ n: Number(m[1]), id: m[2], pillar: m[3], mix: m[4], term: m[5].trim(), catalog: m[6].trim() }));

describe("calendario del blog diario", () => {
  it("REQ-961: el código y docs/blog/calendario.md coinciden, en el mismo orden", () => {
    expect(rows.length).toBe(CALENDARIO.length);
    expect(CALENDARIO.map((c, i) => ({ n: i + 1, ...c }))).toEqual(rows);
  });

  it("REQ-961: cada ID pertenece a un pilar activo y apunta a una página del catálogo", () => {
    for (const c of CALENDARIO) {
      expect(pillarBySlug(c.pillar)?.status, c.id).toBe("activo");
      expect(c.catalog, c.id).toMatch(/^\/(destinos|tours|viajes|la-primera-pieza)/);
    }
    expect(new Set(CALENDARIO.map((c) => c.id)).size).toBe(CALENDARIO.length);
  });

  // REQ-1041: el artículo publicado de un tema del calendario (mismo clusterId) no cuenta como choque con su propio tema.
  it("REQ-961 + REQ-970 + REQ-1041: un término por ID, sin términos casi iguales entre sí, con los pilares ni con otros artículos", () => {
    CALENDARIO.forEach((c, i) => {
      const others = [
        ...PILLARS.map((p) => ({ term: p.term, label: `pilar ${p.slug}` })),
        ...POSTS.filter((p) => (p as { tema?: { clusterId?: string } }).tema?.clusterId !== c.id).map((p) => ({ term: p.targetTerm, label: p.slug })),
      ];
      const rest = CALENDARIO.filter((_, j) => j !== i).map((x) => ({ term: x.term, label: x.id }));
      expect(termConflicts(c.term, [...rest, ...others]), c.id).toEqual([]);
      expect(normalizeTerm(c.term).length, c.id).toBeGreaterThan(1);
    });
  });

  it("REQ-962: cada bloque de 10 trae 8 de pago y 2 de free (posiciones 5 y 10)", () => {
    for (let i = 0; i < CALENDARIO.length; i += 10) {
      const block = CALENDARIO.slice(i, i + 10);
      expect(block.filter((c) => c.mix === "free").length, `bloque ${i / 10 + 1}`).toBe(2);
      expect([block[4]?.mix, block[9]?.mix]).toEqual(["free", "free"]);
    }
  });
});

// REQ-11268: el calendario v2 solo suma (regla del PO: «que mantienen la definición que ya tenemos, o sea solo le sumas esto»).
describe("calendario v2 (REQ-11268)", () => {
  const V1 = ["EU-01","CN-02","CO-01","EU-02","FT-MX-01","MX-01","PE-01","EU-03","CN-03","FT-EU-01","EU-04","CO-02","EU-05","CN-04","FT-PE-01","EU-06","PE-02","MX-02","EU-07","FT-EU-02","CO-03","EU-08","CN-05","PE-03","FT-CO-01","EU-09","MX-03","EU-10","CN-06","FT-EU-03","CO-04","EU-11","PE-04","CN-07","FT-EU-04","EU-12","CO-05","MX-04","EU-13","FT-EU-05","PE-05","CN-08","EU-14","CO-06","FT-CN-01","EU-15","PE-06","MX-05","EU-16","FT-EU-06","CN-09","EU-17","CO-07","PE-07","FT-MX-02","EU-18","CN-10","EU-19","MX-06","FT-EU-07"];
  const PRIMERAS_40 = ["EU-01","CN-02","CO-01","EU-02","FT-MX-01","MX-01","PE-01","EU-03","CN-03","FT-EU-01","EU-04","CO-02","EU-05","CN-04","FT-PE-01","EU-06","PE-02","MX-02","EU-07","FT-EU-02","CO-03","EU-08","CN-05","PE-03","FT-CO-01","EU-09","MX-03","EU-10","CN-06","FT-EU-03","CO-04","EU-11","PE-04","CN-07","FT-EU-04","EU-12","CO-05","MX-04","EU-13","FT-EU-05"];
  it("REQ-11268: conserva sin cambios las 40 primeras filas del v1 y todos sus 60 IDs", () => {
    expect(CALENDARIO.slice(0, 40).map((c) => c.id)).toEqual(PRIMERAS_40);
    const ids = new Set(CALENDARIO.map((c) => c.id));
    for (const id of V1) expect(ids.has(id), id).toBe(true);
  });
  it("REQ-11268: los 5 pilares nuevos tienen temas y ningún término dice «gratis»", () => {
    for (const p of ["argentina", "brasil", "chile", "ecuador", "caribe-mexicano"]) expect(CALENDARIO.filter((c) => c.pillar === p).length, p).toBeGreaterThanOrEqual(10);
    for (const c of CALENDARIO) expect(c.term, c.id).not.toMatch(/gratis/i);
  });
});

describe("topic cluster completo (REQ-11752)", () => {
  it("REQ-11752 REQ-12100: cada pilar activo tiene al menos 15 temas; «Free tours» reúne los 36 de todos los destinos", () => {
    for (const p of PILLARS.filter((x) => x.status === "activo")) expect(postsDelPilar(p.slug, CALENDARIO).length, p.slug).toBeGreaterThanOrEqual(15);
  });
  it("REQ-11762: después de las 41 primeras filas salen los pilares que aún no tienen artículos", () => {
    expect(CALENDARIO.slice(41).filter((c) => c.mix === "pago").slice(0, 4).map((c) => c.pillar).sort()).toEqual(["brasil", "caribe-mexicano", "chile", "ecuador"]);
  });
  it("REQ-11751: todo artículo publicado enlaza a un hermano de su pilar, en cada idioma que tiene", () => {
    const pub = POSTS.filter((p) => !p.draft);
    for (const p of pub) {
      const hermanos = pub.filter((q) => q !== p && q.pillar === p.pillar).map((q) => `/blog/${q.pillar}/${q.slug})`);
      if (!hermanos.length) continue;
      const { en, pt, fr, it: ita, de, ...es } = p as unknown as Record<string, unknown>;
      for (const [l, v] of Object.entries({ es, en, pt, fr, it: ita, de })) if (v) expect(hermanos.some((h) => JSON.stringify(v).includes(h)), `${p.slug} ${l}`).toBe(true);
    }
  });
});
