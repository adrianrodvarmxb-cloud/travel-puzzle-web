import { describe, it, expect } from "vitest";
import { PRIVACIDAD_INTEGRAL } from "./privacidad";

// REQ-11088: L1 del dictamen legal del sitio (pedido del PO, 30-11-2026). Caracterización: el texto ya cumple desde REQ-10791.
describe("REQ-11088: L1 plazos ARCO en días hábiles, sin número de artículo", () => {
  it("REQ-11088: hasta veinte días hábiles para responder y quince días hábiles más para hacerla efectiva", () => {
    expect(PRIVACIDAD_INTEGRAL).toMatch(/veinte \(20\) días hábiles/);
    expect(PRIVACIDAD_INTEGRAL).toMatch(/quince \(15\) días hábiles siguientes/);
    expect(PRIVACIDAD_INTEGRAL).not.toMatch(/en un plazo (máximo )?de 15 días(?! hábiles)/);
  });
  it("REQ-11088: el texto público no cita números de artículo ni de fracción", () => {
    expect(PRIVACIDAD_INTEGRAL).not.toMatch(/\bart(í|i)culo\s+\d+|\bart\.\s*\d+|fracci(ó|o)n\s+[IVXLC\d]+/i);
  });
});
