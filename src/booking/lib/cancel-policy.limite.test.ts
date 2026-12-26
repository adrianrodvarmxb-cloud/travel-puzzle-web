import { describe, expect, it } from "vitest";
import { limiteSinCargo } from "./cancel-policy";

describe("REQ-11835 día y hora límite para cancelar sin cargo", () => {
  it("REQ-11835: resta el plazo del proveedor a la hora de salida, en hora local", () => {
    expect(limiteSinCargo("2027-01-18", "07:30", 24, "es")).toMatch(/domingo 17 de enero de 2027, 07:30 \(hora local\)/i);
    expect(limiteSinCargo("2027-01-03", "07:30", 168, "en")).toMatch(/December 27, 2026, 07:30 \(local time\)/);
    for (const l of ["pt", "fr", "de", "it"] as const) expect(limiteSinCargo("2027-01-18", "07:30", 48, l)).toMatch(/16.*2027.*07:30/);
  });
  it("REQ-11835: sin hora de salida o sin plazo no se inventa un límite", () => {
    expect(limiteSinCargo("2027-01-18", null, 24, "es")).toBeNull();
    expect(limiteSinCargo("2027-01-18", "Mañana", 24, "es")).toBeNull();
    expect(limiteSinCargo("2027-01-18", "07:30", null, "es")).toBeNull();
  });
});
