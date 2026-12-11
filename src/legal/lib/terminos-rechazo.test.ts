import { describe, expect, it } from "vitest";
import { TERMINOS } from "./terminos";

// REQ-11199: si el prestador rechaza, se reembolsa (soporte de FREETOUR, 4-11-2026). Lo cubre el texto §C literal del
// dictamen (REQ-10789/10790, sección «Prestadores de servicios»), que reemplazó al inciso b) anterior; no se edita.
describe("REQ-11199: reembolso si el prestador rechaza la reservación", () => {
  it("REQ-11199: /terminos dice que, si el prestador rechaza la reserva, se reembolsa íntegro lo pagado (a elección del cliente)", () => {
    const l = TERMINOS.split("\n").find((x) => x.startsWith("Cancelación o imposibilidad de prestación por parte del operador"))!;
    expect(l).toBeDefined();
    expect(l).toContain("rechaza la reserva");
    expect(l).toContain("reembolso íntegro de las cantidades efectivamente pagadas");
    expect(TERMINOS).not.toMatch(/freetour/i);
  });
});
