import { describe, it, expect } from "vitest";
import { avisoFalloWorkflow } from "./aviso-fallo";

describe("REQ-11055: aviso al PO cuando un workflow de datos falla", () => {
  it("REQ-11055: el aviso nombra el proceso y lleva el enlace a la corrida", () => {
    const a = avisoFalloWorkflow({ proceso: "Sync diario de Tangol", repo: "o/r", runId: "123", server: "https://github.com" });
    expect(a.asunto).toBe("Falló: Sync diario de Tangol");
    expect(a.texto).toContain("https://github.com/o/r/actions/runs/123");
    expect(a.texto).toMatch(/catálogo anterior/);
  });
  it("REQ-11055: sin datos de la corrida, avisa igual sin enlace", () => {
    expect(avisoFalloWorkflow({ proceso: "X" }).texto).not.toContain("undefined");
  });
});
