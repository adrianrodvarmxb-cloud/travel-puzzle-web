import { describe, expect, it } from "vitest";
import { fichaEjemplo } from "./fixtures";
import { agentViewText } from "./agent-view";

// REQ-11125: la vista de Mila usa la misma redacción de REQ-11118 (definición del PO, vale en todas partes: REQ-10709).
describe("REQ-11125: «Operado por» también en la vista interna de Mila", () => {
  it("REQ-11125: en español dice «Operado por {operador}» y ya no «Opera en destino»", () => {
    const t = agentViewText(fichaEjemplo(), { path: "/x" })!;
    expect(t).toContain("Operado por Operador de ejemplo");
    expect(t).not.toContain("Opera en destino");
  });

  it("REQ-11125: en inglés dice «Operated by {operator}»", () => {
    const f = fichaEjemplo(); f.lang = "en";
    const t = agentViewText(f, { path: "/x" })!;
    expect(t).toContain("Operated by Operador de ejemplo");
    expect(t).not.toContain("Operated locally by");
  });

  it("REQ-11125: sin operador no sale ninguna línea de operador", () => {
    const f = fichaEjemplo(); f.operator = null;
    expect(agentViewText(f, { path: "/x" })!).not.toMatch(/Operado por|Opera en destino/);
  });
});
