import { describe, expect, it } from "vitest";
import { calcularCorte, programarRecordatorios, siguientePaso } from "./plazo";

const AHORA = "2026-12-11T12:00:00.000Z";

describe("plazo y recordatorios (REQ-11254)", () => {
  it("REQ-11254: sin plazo en el convenio, 24 h; con plazo (Exotic 48 h), el del convenio", () => {
    expect(calcularCorte({ ahora: AHORA, plazoHoras: null })).toEqual({ corteAt: "2026-12-12T12:00:00.000Z", motivo: "plazo", sinTiempo: false });
    expect(calcularCorte({ ahora: AHORA, plazoHoras: 48 }).corteAt).toBe("2026-12-13T12:00:00.000Z");
  });

  it("REQ-11254: corta 24 h antes de capture_before o del inicio del tour si llegan antes", () => {
    expect(calcularCorte({ ahora: AHORA, plazoHoras: 48, captureBefore: "2026-12-13T00:00:00.000Z" })).toMatchObject({ corteAt: "2026-12-12T00:00:00.000Z", motivo: "retencion" });
    expect(calcularCorte({ ahora: AHORA, plazoHoras: 48, captureBefore: "2026-12-18T00:00:00.000Z", inicioTour: "2026-12-12T20:00:00.000Z" }))
      .toMatchObject({ corteAt: "2026-12-11T20:00:00.000Z", motivo: "tour", sinTiempo: false });
  });

  it("REQ-11254: si el corte ya pasó no hay tiempo (va a revisión); una fecha ilegible no cuenta", () => {
    expect(calcularCorte({ ahora: AHORA, plazoHoras: 24, inicioTour: "2026-12-12T06:00:00.000Z" })).toMatchObject({ motivo: "tour", sinTiempo: true });
    expect(calcularCorte({ ahora: AHORA, plazoHoras: 24, captureBefore: "pronto" })).toMatchObject({ motivo: "plazo", sinTiempo: false });
  });

  it("REQ-11254: recordatorios a la mitad y 2 h antes del corte; solo el último escala", () => {
    expect(programarRecordatorios({ enviadaAt: AHORA, corteAt: "2026-12-12T12:00:00.000Z" })).toEqual([
      { en: "2026-12-12T00:00:00.000Z", escalar: false },
      { en: "2026-12-12T10:00:00.000Z", escalar: true },
    ]);
    // plazo corto: la mitad cae después del último → solo el último
    expect(programarRecordatorios({ enviadaAt: AHORA, corteAt: "2026-12-11T15:00:00.000Z" })).toEqual([{ en: "2026-12-11T13:00:00.000Z", escalar: true }]);
    // menos de 2 h: ninguno
    expect(programarRecordatorios({ enviadaAt: AHORA, corteAt: "2026-12-11T13:00:00.000Z" })).toEqual([]);
  });

  it("REQ-11254: siguiente paso: esperar, recordar (una vez cada uno) y vencer al corte", () => {
    const base = { enviadaAt: AHORA, corteAt: "2026-12-12T12:00:00.000Z" };
    expect(siguientePaso({ ...base, recordatoriosEnviados: 0, ahora: "2026-12-11T20:00:00.000Z" })).toEqual({ tipo: "esperar" });
    expect(siguientePaso({ ...base, recordatoriosEnviados: 0, ahora: "2026-12-12T01:00:00.000Z" })).toEqual({ tipo: "recordar", numero: 1, escalar: false });
    expect(siguientePaso({ ...base, recordatoriosEnviados: 1, ahora: "2026-12-12T05:00:00.000Z" })).toEqual({ tipo: "esperar" });
    expect(siguientePaso({ ...base, recordatoriosEnviados: 1, ahora: "2026-12-12T10:30:00.000Z" })).toEqual({ tipo: "recordar", numero: 2, escalar: true });
    expect(siguientePaso({ ...base, recordatoriosEnviados: 2, ahora: "2026-12-12T11:00:00.000Z" })).toEqual({ tipo: "esperar" });
    expect(siguientePaso({ ...base, recordatoriosEnviados: 2, ahora: "2026-12-12T12:00:00.000Z" })).toEqual({ tipo: "vencida" });
  });
});
