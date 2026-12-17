import { describe, expect, it } from "vitest";
import { estimadoFormulario } from "./money";
import { tripCopy } from "./copy";

const rates = { USD: 18, EUR: 20, date: "2026-12-11" };

describe("REQ-11374: el formulario muestra el precio en pesos finales y sin «Tu asesor confirma precio» con retención", () => {
  it("REQ-11374: USD 1,000 → MXN con el 3 % incluido (18 × 1.03 = 18,540) y nota de precio final", () => {
    const v = estimadoFormulario(1000, "USD", rates, "es", { cardHold: true, asesorNote: tripCopy("es").estimateNote });
    expect(v.main).toBe("MXN $18,540");
    expect(v.note).toBe("Equivale a $1,000 USD · Precio final en pesos"); // REQ-11458: + moneda del proveedor
    expect(v.note).not.toContain("asesor");
  });
  it("REQ-11374: sin retención se conserva la nota del asesor (flujo de enlace de pago)", () => {
    const v = estimadoFormulario(1000, "MXN", null, "es", { cardHold: false, asesorNote: tripCopy("es").estimateNote });
    expect(v.main).toBe("MXN $1,000");
    expect(v.note).toBe("Tu asesor confirma precio y disponibilidad.");
  });
  it("REQ-11374: la cardMissing (REQ-11382) existe en español e inglés", () => {
    expect(tripCopy("es").cardMissing).toContain("falta tu tarjeta");
    expect(tripCopy("en").cardMissing).toContain("card is missing");
  });
});
