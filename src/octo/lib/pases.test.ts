import { describe, it, expect } from "vitest";
import { pasesOcto } from "./pases";

describe("pases de OCTO", () => {
  it("REQ-11187: un QR por persona y su PDF pasan al modelo común", () => {
    const e = pasesOcto({ supplierReference: "BB-1", items: [{ kind: "ticket", qr: "Q1", pdfUrl: "https://v/1.pdf" }, { kind: "ticket", qr: "Q2", pdfUrl: null }] }, "Big Bus París");
    expect(e.servicios[0].codigos.map((c) => c.valor)).toEqual(["Q1", "Q2"]);
    expect(e.servicios[0].enlaces).toEqual([{ url: "https://v/1.pdf", formato: "pdf", etiqueta: null }]);
    expect(e.servicios[0].referenciaProveedor).toBe("BB-1");
  });
});
