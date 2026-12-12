// REQ-11115 (PO, 5-12-2026: «Actualiza su prompt/doc y el validador en el MISMO PR, para que no se desalineen»).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { priorityProblem } from "./lib/guias-catalog";

const doc = readFileSync("docs/guias/agente-guias.md", "utf8");
const prompt = doc.split("## Prompt")[1] ?? "";

describe("REQ-11115: prompt del agente de guías alineado con el validador", () => {
  it("REQ-11115: el prompt usa providerIds del catálogo vía guias-tema.ts y valida con guias-ciudad.ts", () => {
    expect(prompt).toContain("providerIds");
    expect(prompt).toContain("/api/guias/ciudades");
    expect(prompt).toContain("src/scripts/guias-tema.ts");
    expect(prompt).toContain("src/scripts/guias-ciudad.ts validar");
    expect(prompt).toMatch(/validador rechaza la guía de una ciudad solo FREETOUR/);
  });
  it("REQ-11115: el prompt ya no deduce el proveedor abriendo páginas ni exige que la ciudad esté en el sitemap (REQ-10963)", () => {
    expect(prompt).not.toMatch(/abre su página de ciudad o sus fichas en producción/);
    expect(prompt).not.toMatch(/confirma que la ciudad esté también en .*sitemap-destinos\.xml/);
  });
  it("REQ-11115: el motivo del validador remite a la misma herramienta que el prompt", () => {
    const pages = [{ key: "ar/rosario", path: "/destinos/ar/rosario", tours: 1, indexed: true, providerIds: ["tangol"] }, { key: "es/sevilla", path: "/destinos/es/sevilla", tours: 1, indexed: false, providerIds: [] }];
    expect(priorityProblem("es/sevilla", pages, new Set())).toContain("guias-tema.ts");
  });
});

// REQ-11276: reglas SEO de Valor Proyectos en el prompt de las guías.
describe("REQ-11276: el prompt de guías trae las reglas SEO de Valor Proyectos", () => {
  it("REQ-11276: término único, título de 60, respuesta primero, enlaces internos y schema por código", () => {
    expect(prompt).toContain("REQ-11276");
    expect(prompt).toMatch(/sin canibalización/);
    expect(prompt).toMatch(/60 caracteres o menos/);
    expect(prompt).toMatch(/Respuesta primero/);
    expect(prompt).toMatch(/nunca «aquí» ni «clic»/);
    expect(prompt).toMatch(/datos estructurados .* los pone el código/);
  });
});
