import { describe, expect, it } from "vitest";
import { armarAvance, olasDeFila, banderasDeFila, queFalta, type FilaAvance } from "./avance-por-ola";

const fila = (id: string, texto: string, estado: string, extra: Partial<FilaAvance> = {}): FilaAvance => ({
  id, tipo: "CÓDIGO", estado, texto, responsable: "agente", ...extra,
});

const deps = {
  estaCerrado: (e: string) => /^CUMPLIDO/.test(e),
  motivo: (e: string) => (/OK del PO/.test(e) ? "Decisión, firma u OK del PO" : "A medias"),
  banderas: { TANGOL_RESERVA_AUTO_ENABLED: "false", FICHA_UNICA_TANGOL_ENABLED: "true" } as Record<string, string>,
};

describe("REQ-11157: avance por ola desde docs/requisitos.md", () => {
  it("REQ-11157: una fila del plan de la ficha única cae en la ola que menciona (0–15 y P)", () => {
    expect(olasDeFila(fila("REQ-10566", "| REQ-10566 | Ola 8 PR 4c-i |", "EN CURSO"))).toEqual({ plan: "ficha", olas: ["8"] });
    expect(olasDeFila(fila("REQ-10700", "ola 15 y ola P", "PENDIENTE"))).toEqual({ plan: "ficha", olas: ["15", "P"] });
  });

  it("REQ-11157: las olas de la auditoría del 4-12 (frente #888) no se mezclan con las del plan", () => {
    const r = olasDeFila(fila("REQ-11063", "Auditoría 4-12-2026 H38 … frente #888", "PENDIENTE (Fase 2, ola 4)"));
    expect(r).toEqual({ plan: "auditoria", olas: ["4"] });
    expect(olasDeFila(fila("REQ-11013", "… (frente #888)", "EN CURSO (ola 3b; tests verdes)"))).toEqual({ plan: "auditoria", olas: ["3b"] });
  });

  it("REQ-11157: folios anteriores al plan de reservas (REQ-10546) con «ola N» quedan fuera (otros planes)", () => {
    expect(olasDeFila(fila("REQ-3370", "tangol ola 2 filas Tour", "PENDIENTE"))).toEqual({ plan: "otro", olas: ["2"] });
    expect(olasDeFila(fila("REQ-10600", "sin mención", "PENDIENTE"))).toBeNull();
  });

  it("REQ-11157: «ola 12» no cuenta también como «ola 1» ni «ola 1a» como ola 1", () => {
    expect(olasDeFila(fila("REQ-10944", "Ola 12 PR 2", "EN CURSO"))?.olas).toEqual(["12"]);
  });

  it("REQ-11157: banderas nombradas en la fila con su valor de wrangler.jsonc; sin valor dice «no está»", () => {
    const f = fila("REQ-10566", "tras `TANGOL_RESERVA_AUTO_ENABLED` = \"false\" y `OTRA_ENABLED`", "EN CURSO");
    expect(banderasDeFila(f, deps.banderas)).toEqual(["`TANGOL_RESERVA_AUTO_ENABLED`=false", "`OTRA_ENABLED`=no está en wrangler.jsonc"]);
  });

  it("REQ-11157: qué falta = la nota del inventario si existe; si no, el estado; nunca texto inventado", () => {
    expect(queFalta("EN CURSO · Qué falta (inventario frente 5, 6-12-2026, 8.º lote): el humo del PR")).toBe("el humo del PR");
    expect(queFalta("EN CURSO (falta OK visual del PO)")).toBe("EN CURSO (falta OK visual del PO)");
    expect(queFalta("PENDIENTE")).toBe("PENDIENTE (el estado no dice qué falta)");
  });

  it("REQ-11157: el documento agrupa por ola en orden, cuenta cerradas y abiertas y lista solo las abiertas", () => {
    const filas = [
      fila("REQ-10566", "Ola 8 PR 4c `TANGOL_RESERVA_AUTO_ENABLED`", "EN CURSO (falta OK del PO)", { responsable: "agente (Fable)" }),
      fila("REQ-10565", "Ola 8 PR 4b", "CUMPLIDO"),
      fila("REQ-10979", "ola 15 rendimiento", "EN CURSO"),
      fila("REQ-11063", "frente #888", "PENDIENTE (Fase 2, ola 4)"),
    ];
    const md = armarAvance(filas, deps, "10-12-2026");
    expect(md).toContain("## Plan de la ficha única");
    expect(md.indexOf("### Ola 8")).toBeLessThan(md.indexOf("### Ola 15"));
    expect(md).toMatch(/### Ola 8 · Paso de reserva único · 1 abiertas de 2/);
    expect(md).toContain("| REQ-10566 | EN CURSO (falta OK del PO) | `TANGOL_RESERVA_AUTO_ENABLED`=false | ver «Estado» | Decisión, firma u OK del PO · agente (Fable) |");
    expect(md).not.toContain("| REQ-10565 |");
    expect(md).toContain("## Auditoría del 4-12-2026, fase 2 (frente #888)");
    expect(md).toContain("### Ola 4 · 1 abiertas de 1");
  });

  it("REQ-11157: una barra «|» dentro de un estado no rompe la tabla del documento", () => {
    const md = armarAvance([fila("REQ-10700", "ola 0", "EN CURSO (a | b)")], deps, "10-12-2026");
    expect(md).toContain("EN CURSO (a / b)");
  });

  it("REQ-11157: sin nota de inventario la columna «Qué falta» no repite el estado; con estado a secas lo dice", () => {
    const md = armarAvance([fila("REQ-10701", "ola 0", "PENDIENTE")], deps, "10-12-2026");
    expect(md).toContain("| REQ-10701 | PENDIENTE | — | PENDIENTE (el estado no dice qué falta) |");
  });
});
