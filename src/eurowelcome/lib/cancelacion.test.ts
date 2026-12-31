import { describe, it, expect } from "vitest";
import { penalidadCircuito, puedeCancelarPorApi } from "./cancelacion";

// Textos de la política publicada en la documentación de Travelzee.
const POLITICA = ["Between 11 and 28 days before departure 25%", "Between 2 and 10 days before departure 60%", "Less than 48 hours or “no show” 100%"];
const salida = "2027-07-21";
const antes = (horas: number) => new Date(Date.parse(`${salida}T00:00:00Z`) - horas * 3_600_000);
const p = (horas: number, habitaciones = 1, politica = POLITICA) => penalidadCircuito({ salida, ahora: antes(horas), habitaciones, politica });

describe("REQ-12458: penalidad de cancelación de un circuito de Eurowelcome", () => {
  it("REQ-12458: 25 % de 28 a 11 días, 60 % de 10 a 2 y 100 % con menos de 48 h", () => {
    expect([p(28 * 24), p(11 * 24), p(10 * 24), p(2 * 24), p(47), p(0)]).toEqual([25, 25, 60, 60, 100, 100]);
  });
  it("REQ-12458: lo que su política no dice no se inventa: más de 28 días, 5 habitaciones o sin esa política", () => {
    expect([p(29 * 24), p(100, 5), p(100, 1, []), p(100, 1, ["Free up to 48 hours before"])]).toEqual([null, null, null, null]);
  });
  it("REQ-12458: por API solo se cancela hasta 48 h antes", () => {
    expect(puedeCancelarPorApi(salida, antes(48))).toBe(true);
    expect(puedeCancelarPorApi(salida, antes(47))).toBe(false);
  });
});
