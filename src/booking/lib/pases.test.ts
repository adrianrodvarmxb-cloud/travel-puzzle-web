import { describe, it, expect } from "vitest";
import { codigoPorPasajero, hayPases, htmlPases, normalizarEntrega, textoPases } from "./pases";

describe("pases de cualquier proveedor", () => {
  it("REQ-11187: un código por pasajero, con asiento y simbología, sin repetidos ni vacíos", () => {
    const e = normalizarEntrega("X", [{ servicio: "Museo", referenciaProveedor: "OP-1", simbologia: "CODE_128",
      codigos: [{ valor: "A1", asiento: "Fila 3 · 10" }, { valor: "A2", pasajero: "Ana" }, { valor: "A2" }, { valor: "" }] }]);
    expect(e.servicios[0].codigos.map((c) => c.valor)).toEqual(["A1", "A2"]);
    expect(e.servicios[0].simbologia).toBe("CODE_128");
    expect(e.descartados).toBe(2);
    expect(codigoPorPasajero(e)).toBe(true);
    expect(textoPases(e)).toEqual(["Museo (Ref. del operador: OP-1)", "- Boleto 1 de 2 · Asiento Fila 3 · 10: A1", "- Boleto 2 de 2 · Ana: A2"]);
  });
  it("REQ-11187: pases por URL solo https, PDF o HTML", () => {
    const e = normalizarEntrega("X", [{ servicio: "Tour", enlaces: [{ url: "https://op.example/v.pdf", formato: "pdf" }, { url: "http://inseguro", formato: "pdf" }, { url: "javascript:alert(1)", formato: "html" }] }]);
    expect(e.servicios[0].enlaces).toEqual([{ url: "https://op.example/v.pdf", formato: "pdf", etiqueta: null }]);
    expect(e.descartados).toBe(2);
    expect(hayPases(e)).toBe(true);
    expect(htmlPases(e)).toContain('href="https://op.example/v.pdf"');
  });
  it("REQ-11187: un servicio sin nada que mostrar no aparece y un registro malo no tumba la entrega", () => {
    const e = normalizarEntrega("X", [{ servicio: "Vacío" }, 42, { servicio: "Bien", codigos: [{ valor: "Z" }] }]);
    expect(e.servicios.map((s) => s.servicio)).toEqual(["Bien"]);
    expect(e.descartados).toBe(1);
    expect(codigoPorPasajero(e)).toBe(false);
    expect(hayPases(normalizarEntrega("X", []))).toBe(false);
  });
  it("REQ-11187: el HTML escapa lo que manda el proveedor", () => {
    const e = normalizarEntrega("X", [{ servicio: "<b>x</b>", codigos: [{ valor: "<script>" }] }]);
    expect(htmlPases(e)).not.toContain("<script>");
  });
});
