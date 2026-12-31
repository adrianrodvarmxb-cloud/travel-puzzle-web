import { describe, it, expect } from "vitest";
import { falloGmail, falloTotal } from "./fallo-total";

describe("REQ-11996: una corrida donde todo falla no termina en verde", () => {
  it("REQ-11996: errores y nada logrado es fallo total", () => {
    expect(falloTotal(0, ["a: 500"])).toBe(true);
  });
  it("REQ-11996: un error parcial o sin errores no lo es", () => {
    expect(falloTotal(1, ["b: 500"])).toBe(false);
    expect(falloTotal(0, [])).toBe(false);
  });
});

describe("REQ-11996: corrida de Gmail", () => {
  const base = { hilos: 55, registrados: 0, historicos: 0, noGuardados: 0, errores: ["hilo 1a2c: gmail 403"] };
  it("REQ-11996: un hilo ilegible entre muchos, sin nada que guardar, no pone la corrida en rojo", () => {
    expect(falloGmail(base)).toBe(false);
  });
  it("REQ-11996: rojo si no se leyó ningún hilo o si todo lo enviado al sitio falló", () => {
    expect(falloGmail({ ...base, hilos: 0 })).toBe(true);
    expect(falloGmail({ ...base, noGuardados: 2 })).toBe(true);
    expect(falloGmail({ ...base, noGuardados: 2, registrados: 1 })).toBe(false);
    expect(falloGmail({ ...base, hilos: 0, errores: [] })).toBe(false);
  });
});
