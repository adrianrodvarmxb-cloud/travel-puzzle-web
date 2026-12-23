// REQ-11234: destinos de los avisos al PO (dos WhatsApp de Adri + correo a Adri y Claudia).
import { describe, expect, it } from "vitest";
import { leerDestinos } from "./destinos-po";

describe("REQ-11234: RESUMEN_DESTINOS con los números del PO antes de «|»", () => {
  it("REQ-11234: antes de «|» = números del PO (todos reciben cada aviso); todos juntos = resumen semanal", () => {
    expect(leerDestinos("5215550000001,5215550000002|5215536490320")).toEqual({ po: ["5215550000001", "5215550000002"], todos: ["5215550000001", "5215550000002", "5215536490320"] });
  });
  it("REQ-11234: sin «|» se comporta como hasta hoy (el PO es el primero)", () => {
    expect(leerDestinos("5215550000003,5215536490320,5215550000002")).toEqual({ po: ["5215550000003"], todos: ["5215550000003", "5215536490320", "5215550000002"] });
  });
  it("REQ-11234: espacios, «+» y repetidos no estorban; vacío = nadie", () => {
    expect(leerDestinos(" +52 1 555 000 0001 | 5215550000001 ,5215536490320 ")).toEqual({ po: ["5215550000001"], todos: ["5215550000001", "5215536490320"] });
    expect(leerDestinos(undefined)).toEqual({ po: [], todos: [] });
  });
});

// REQ-11234 (PO, 17-12-2026: avisos «a mí y a Claudia»): Claudia recibe cada aviso al PO, no solo el semanal.
import { readFileSync } from "node:fs";
import { expandirWrangler } from "@/site/lib/banderas";
describe("REQ-11234: Claudia recibe todos los avisos (17-12-2026)", () => {
  it("REQ-11234, REQ-11706: los números viven en el secreto RESUMEN_DESTINOS, no a la vista en el repo público", () => {
    // PO 21-12-2026 (REQ-11706): el repo es público. Que Claudia vaya antes de «|» se revisa al cargar el secreto.
    expect(expandirWrangler(readFileSync("wrangler.jsonc", "utf8"))).not.toMatch(/"RESUMEN_DESTINOS"\s*:/);
    const y = readFileSync(".github/workflows/tangol-sync.yml", "utf8");
    expect(y).not.toMatch(/RESUMEN_DESTINOS:\s*"/);
    expect(y).toContain("RESUMEN_DESTINOS: ${{ secrets.RESUMEN_DESTINOS }}");
    const claudia = "5215550000002";
    expect(leerDestinos(`5215550000001,${claudia}|`).po).toContain(claudia);
  });
});

import { readdirSync } from "node:fs";
describe("REQ-11019: sin teléfonos personales en las pruebas de proveedores", () => {
  it("REQ-11019: todo celular 521… es ficticio (555) o el WhatsApp público de Travel Puzzle", () => {
    const reales = readdirSync("src/proveedores", { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".test.ts"))
      .flatMap((f) => readFileSync(`src/proveedores/${f}`, "utf8").match(/521\d{10}/g) ?? [])
      .filter((n) => !n.startsWith("521555") && n !== "5215536490320");
    expect(reales).toEqual([]);
  });
});
