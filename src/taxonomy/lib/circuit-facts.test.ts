import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_DICTIONARY as D } from "../data/index";
import { circuitFacts, taxonomyCircuitsEnabled } from "./circuit-facts";
import { ATRIBUTOS_FACETA, ATRIBUTOS_FILTRO, FORMATOS_FILTRO, TEMAS_FILTRO } from "./filters";

import { expandirWrangler } from "@/site/lib/banderas";
describe("T6b facetas de circuitos en la ficha (REQ-421, REQ-422, REQ-423, REQ-424)", () => {
  it("REQ-1303: TAXONOMY_CIRCUITS_ENABLED encendida (gate C, lote REQ-1518 escrito); TAXONOMY_CIRCUIT_EXTRA_ENABLED sigue en \"false\" (sin dato)", () => {
    expect(taxonomyCircuitsEnabled({})).toBe(false);
    expect(taxonomyCircuitsEnabled({ TAXONOMY_CIRCUITS_ENABLED: "true" })).toBe(true);
    const w = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
    expect(w).toMatch(/"TAXONOMY_CIRCUITS_ENABLED":\s*"true"/);
    expect(w).toMatch(/"TAXONOMY_CIRCUIT_EXTRA_ENABLED":\s*"false"/);
  });
  it("REQ-422 / REQ-421 / REQ-423 circuito de 8 días, moderado, con opciones en grupo y privada", () => {
    expect(circuitFacts({ kind: "circuito", difficultyLevel: 3, durationDays: 8, options: [{ mode: "group" }, { mode: "private" }] }, D, "es")).toEqual({
      dificultad: "Dificultad 3 de 5 · Moderado: Varias horas a pie o algo de altura.",
      grupo: "Tipo de grupo: En grupo · Privado",
      dias: "6 a 9 días",
    });
  });
  it("REQ-421 a la medida; REQ-423 límites 5/6 y 14/15", () => {
    expect(circuitFacts({ kind: "personalizado", durationDays: 5 }, D, "es")).toMatchObject({ grupo: "Tipo de grupo: A la medida", dias: "1 a 5 días" });
    expect(circuitFacts({ kind: "circuito", durationDays: 15 }, D, "es").dias).toBe("15 días o más");
    expect(circuitFacts({ kind: "circuito", durationDays: 14 }, D, "es").dias).toBe("10 a 14 días");
  });
  it("REQ-422 sin dato no se muestra nada (ni «sin dato»); un tour de un día no lleva grupo ni días", () => {
    expect(circuitFacts({ kind: "circuito", difficultyLevel: null, durationDays: null }, D, "es")).toEqual({ dificultad: null, grupo: null, dias: null });
    expect(circuitFacts({ kind: "tour", difficultyLevel: 2, durationDays: 1, options: [{ mode: "group" }] }, D, "es")).toEqual({ dificultad: "Dificultad 2 de 5 · Ligero: Caminatas cortas en terreno plano.", grupo: null, dias: null });
  });
  it("REQ-422 en inglés, nombre del nivel sin la línea (la línea se traduce en el flujo de traducción)", () => {
    expect(circuitFacts({ kind: "circuito", difficultyLevel: 4, durationDays: 3 }, D, "en")).toMatchObject({ dificultad: "Difficulty 4/5 · Demanding", dias: "1–5 days" });
  });
  it("REQ-1520 (REQ-1519): la dificultad sale solo del nivel revisado; «facil» sin nivel no se muestra", () => {
    expect(circuitFacts({ kind: "circuito", difficulty: "facil", difficultyLevel: null, durationDays: 8 }, D, "es").dificultad).toBeNull();
    expect(circuitFacts({ kind: "tour", difficulty: "exigente", durationDays: 1 }, D, "es").dificultad).toBeNull();
    expect(circuitFacts({ kind: "tour", difficulty: "facil", difficultyLevel: 5, durationDays: 1 }, D, "es").dificultad).toBe("Dificultad 5 de 5 · Muy exigente: Trekking de varios días o gran altitud; requiere buena condición.");
  });
  it("REQ-1520: un traslado nunca lleva dificultad, aunque tenga nivel", () => {
    expect(circuitFacts({ kind: "transporte", difficultyLevel: 2, durationDays: 1 }, D, "es").dificultad).toBeNull();
  });
  it("REQ-1520: un nivel fuera de 1–5 no se muestra", () => {
    for (const n of [0, 6, 2.5]) expect(circuitFacts({ kind: "tour", difficultyLevel: n, durationDays: 1 }, D, "es").dificultad).toBeNull();
  });
});

/** Recorre una carpeta y devuelve todas las rutas relativas (carpetas y archivos). */
function rutas(dir: string, base = dir): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    const rel = p.slice(base.length + 1);
    return statSync(p).isDirectory() ? [rel, ...rutas(p, base)] : [rel];
  });
}

describe("REQ-424: facetas de circuito sin dato y colección «Luna de miel»", () => {
  it("REQ-424: «presupuesto» no existe como faceta (descartado en el diccionario, fuera de filtros y de la ficha)", () => {
    const terminos = D.terminos as unknown as { slug: string; eje: string; estado: string }[];
    const p = terminos.filter((t) => t.slug === "presupuesto");
    expect(p.length).toBe(1);
    expect(p[0].estado).toBe("descartado");
    // Ningún término activo o tras bandera se llama presupuesto en ningún eje.
    expect(terminos.filter((t) => /presupuesto|budget/i.test(t.slug) && t.estado !== "descartado")).toEqual([]);
    // No está en ninguna lista de filtros ni facetas.
    const filtros: readonly string[] = [...FORMATOS_FILTRO, ...TEMAS_FILTRO, ...ATRIBUTOS_FILTRO, ...ATRIBUTOS_FACETA];
    expect(filtros).not.toContain("presupuesto");
    // La ficha de un circuito solo da dificultad, grupo y días: sin presupuesto.
    const f = circuitFacts({ kind: "circuito", difficultyLevel: 3, durationDays: 8, options: [{ mode: "group" }] }, D, "es");
    expect(Object.keys(f).sort()).toEqual(["dias", "dificultad", "grupo"]);
    expect(JSON.stringify(f)).not.toMatch(/presupuesto/i);
  });

  it("REQ-424: «Luna de miel» no se publica sin inventario (sin ruta, sin término publicado y sin entrada de sitemap)", () => {
    const luna = /luna[-_ ]?de[-_ ]?miel|honeymoon/i;
    // Ninguna ruta de la app lleva luna de miel.
    expect(rutas("src/app").filter((r) => luna.test(r))).toEqual([]);
    // Ningún término del diccionario lo publica.
    const terminos = D.terminos as unknown as { slug: string; estado: string; termino_es?: string; termino_en?: string }[];
    expect(terminos.filter((t) => luna.test(`${t.slug} ${t.termino_es ?? ""} ${t.termino_en ?? ""}`) && t.estado === "activo")).toEqual([]);
    // Ningún sitemap la lista.
    for (const s of ["sitemap-index.xml", "sitemap-paginas.xml", "sitemap-destinos.xml", "sitemap-viajes.xml"]) {
      expect(readFileSync(join("src/app", s, "route.ts"), "utf8")).not.toMatch(luna);
    }
  });
});
