import { describe, it, expect } from "vitest";
import { enVentanaBigBus, planBigBus } from "./sync-window";

const t = (h: number, m: number) => new Date(Date.UTC(2026, 11, 5, h, m));

describe("REQ-11051: ventana de reintentos del catálogo de Big Bus", () => {
  it("REQ-11051: el cron lo llama a las 12:20, 12:30, 12:40 y 12:50 UTC, y en ningún otro minuto", () => {
    expect([20, 30, 40, 50].map((m) => enVentanaBigBus(t(12, m)))).toEqual([true, true, true, true]);
    expect([enVentanaBigBus(t(12, 21)), enVentanaBigBus(t(12, 10)), enVentanaBigBus(t(13, 20))]).toEqual([false, false, false]);
  });
  it("REQ-11051: si hoy ya salió bien, no vuelve a correr", () => {
    expect(planBigBus({ now: t(12, 30), okHoy: true })).toEqual({ correr: false, ultimo: false });
  });
  it("REQ-11051: sin éxito hoy corre; el de las 12:50 es el último intento (avisa si falla)", () => {
    expect(planBigBus({ now: t(12, 30), okHoy: false })).toEqual({ correr: true, ultimo: false });
    expect(planBigBus({ now: t(12, 50), okHoy: false })).toEqual({ correr: true, ultimo: true });
  });
});
