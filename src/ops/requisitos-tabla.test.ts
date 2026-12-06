// REQ-11122: una celda de docs/requisitos.md con «|» dentro va escapada (`\|`) y ninguna fila tiene más
// celdas que el encabezado de su tabla; si no, el estado leído es otra celda (REQ-11015 salía «Travel Puzzle»).
// npx vitest run src/ops/requisitos-tabla.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { celdas, filasConCeldasDeMas, filasDeRequisitos } from "./lib/requisitos-evidencia";
import { filas } from "../scripts/dependencias-detenidas";

const tabla = (filas: string[]) => ["| ID | Tipo | Estado |", "|---|---|---|", ...filas].join("\n");

describe("REQ-11122: celdas con «|» escapado en la tabla de requisitos", () => {
  it("REQ-11122: `\\|` no parte la celda; el estado es la última celda real", () => {
    const l = "| REQ-1 | CÓDIGO | PENDIENTE; plantilla «Qué hacer en X \\| Travel Puzzle» |";
    expect(celdas(l)).toHaveLength(3);
    expect(filasDeRequisitos(l)[0].estado).toBe("PENDIENTE; plantilla «Qué hacer en X \\| Travel Puzzle»");
  });

  it("REQ-11122: el inventario del frente 5 lee el mismo estado (sin «Sin clasificar» por una barra)", () => {
    const [f] = filas(tabla(["| REQ-1 | CÓDIGO | algo | PENDIENTE (`A\\|B`) |"]));
    expect(f.estado).toBe("PENDIENTE (`A\\|B`)");
  });

  it("REQ-11122: detecta la fila con una barra sin escapar o un «||» de más, y no la que está bien", () => {
    const md = tabla(["| REQ-1 | CÓDIGO | CUMPLIDO |", "| REQ-2 | CÓDIGO | — || CUMPLIDO |", "| REQ-3 | CÓDIGO | ver `A|B` |", "| REQ-4 | CÓDIGO | ver `A\\|B` |"]);
    expect(filasConCeldasDeMas(md)).toEqual(["REQ-2", "REQ-3"]);
  });

  it("REQ-11122: cada tabla se mide con su propio encabezado", () => {
    const md = tabla(["| REQ-1 | CÓDIGO | CUMPLIDO |"]) + "\n\n| ID | Estado |\n|---|---|\n| REQ-2 | CUMPLIDO |\n| REQ-3 | CÓDIGO | CUMPLIDO |";
    expect(filasConCeldasDeMas(md)).toEqual(["REQ-3"]);
  });

  it("REQ-11122: en este repo, ninguna fila de docs/requisitos.md tiene más celdas que su encabezado", () => {
    expect(filasConCeldasDeMas(readFileSync("docs/requisitos.md", "utf8"))).toEqual([]);
  });
});
