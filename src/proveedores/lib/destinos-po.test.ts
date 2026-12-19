// REQ-11234: destinos de los avisos al PO (dos WhatsApp de Adri + correo a Adri y Claudia).
import { describe, expect, it } from "vitest";
import { leerDestinos } from "./destinos-po";

describe("REQ-11234: RESUMEN_DESTINOS con los números del PO antes de «|»", () => {
  it("REQ-11234: antes de «|» = números del PO (todos reciben cada aviso); todos juntos = resumen semanal", () => {
    expect(leerDestinos("5216184486729,5216181129459|5215536490320")).toEqual({ po: ["5216184486729", "5216181129459"], todos: ["5216184486729", "5216181129459", "5215536490320"] });
  });
  it("REQ-11234: sin «|» se comporta como hasta hoy (el PO es el primero)", () => {
    expect(leerDestinos("5215548538822,5215536490320,5216181129459")).toEqual({ po: ["5215548538822"], todos: ["5215548538822", "5215536490320", "5216181129459"] });
  });
  it("REQ-11234: espacios, «+» y repetidos no estorban; vacío = nadie", () => {
    expect(leerDestinos(" +52 1 618 448 6729 | 5216184486729 ,5215536490320 ")).toEqual({ po: ["5216184486729"], todos: ["5216184486729", "5215536490320"] });
    expect(leerDestinos(undefined)).toEqual({ po: [], todos: [] });
  });
});

// REQ-11234 (PO, 17-12-2026: avisos «a mí y a Claudia»): Claudia recibe cada aviso al PO, no solo el semanal.
import { readFileSync } from "node:fs";
import { expandirWrangler } from "@/site/lib/banderas";
describe("REQ-11234: Claudia recibe todos los avisos (17-12-2026)", () => {
  it("REQ-11234: en wrangler.jsonc y en tangol-sync.yml el número de Claudia va antes de «|»", () => {
    // PO 18-12-2026: el WhatsApp personal de Claudia es 618 112 9459. El 55 3649 0320 es el número de Travel Puzzle (el que
    // envía): no puede mandarse avisos a sí mismo (Meta «(#100) Invalid parameter»), así que nunca va en los destinos.
    const claudia = "5216181129459";
    const propio = "5215536490320";
    const w = expandirWrangler(readFileSync("wrangler.jsonc", "utf8")).match(/"RESUMEN_DESTINOS":\s*"([^"]*)"/)![1];
    expect(leerDestinos(w).po).toContain(claudia);
    expect(leerDestinos(w).todos).not.toContain(propio);
    const y = [...readFileSync(".github/workflows/tangol-sync.yml", "utf8").matchAll(/RESUMEN_DESTINOS:\s*"([^"]*)"/g)].map((m) => m[1]);
    expect(y.length).toBeGreaterThan(0);
    for (const v of y) { expect(leerDestinos(v).po).toContain(claudia); expect(leerDestinos(v).todos).not.toContain(propio); }
  });
});
