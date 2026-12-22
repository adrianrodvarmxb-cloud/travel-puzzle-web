import { describe, expect, it } from "vitest";
import { encabezadosReembolso, tramosReembolso } from "./tramos-reembolso";

describe("REQ-10915: tramos de reembolso por plazos", () => {
  const FCH = [{ daysBefore: 46, refundPct: 100 }, { daysBefore: 30, refundPct: 90 }, { daysBefore: 17, refundPct: 80 }, { daysBefore: 16, refundPct: 70 }, { daysBefore: 3, refundPct: 50 }, { daysBefore: 0, refundPct: 0 }];
  it("REQ-10915: los plazos no se traslapan, van del más largo al más corto y sin reembolso se dice con palabras", () => {
    expect(tramosReembolso([...FCH].reverse(), "es").map((t) => [t.plazo, t.reembolso])).toEqual([
      ["46 días antes o más", "100 %"], ["De 45 a 30 días antes", "90 %"], ["De 29 a 17 días antes", "80 %"], ["16 días antes", "70 %"], ["De 15 a 3 días antes", "50 %"], ["Menos de 3 días antes", "Sin reembolso"],
    ]);
    expect(tramosReembolso(FCH, "es").at(-1)!.linea).toBe("Menos de 3 días antes: sin reembolso.");
    expect(tramosReembolso([], "es")).toEqual([]);
  });
  it("REQ-10915: con texto propio en los 6 idiomas", () => {
    const l = ["es", "en", "pt", "fr", "de", "it"];
    expect(new Set(l.map((x) => tramosReembolso(FCH, x)[1].linea)).size).toBe(6);
    expect(new Set(l.map((x) => encabezadosReembolso(x).plazo)).size).toBe(6);
  });
});
