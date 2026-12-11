import { describe, expect, it } from "vitest";
import { TERMINOS } from "./terminos";

// REQ-11199: inciso b) de «Tours ofrecidos en este sitio» (soporte de FREETOUR, 4-11-2026: reembolso automático si el operador rechaza).
describe("REQ-11199: reembolso automático si el prestador rechaza la reservación (inciso b)", () => {
  it("REQ-11199: el inciso b) dice que, si el prestador rechaza la reservación, lo pagado se reembolsa automáticamente", () => {
    const b = TERMINOS.split("\n").find((l) => l.startsWith("- b) Tours y actividades con costo de prestadores locales"))!;
    expect(b).toBeDefined();
    expect(b).toContain("Si el prestador rechaza la reservación, se reembolsa automáticamente lo pagado.");
    expect(b).not.toMatch(/freetour/i);
  });
});
