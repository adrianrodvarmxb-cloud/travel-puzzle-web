// REQ-11181: Mila evalúa la política de cada proveedor. npx vitest run src/agente/lib/politica.test.ts
import { describe, it, expect } from "vitest";
import { evaluarPolitica, reembolsoPct, textoPolitica } from "./politica";

const tiers = [{ daysBefore: 62, refundPct: 100 }, { daysBefore: 30, refundPct: 70 }, { daysBefore: 15, refundPct: 50 }, { daysBefore: 3, refundPct: 0 }];
const ahora = new Date("2026-12-10T20:00:00Z"); // 14:00 CDMX

describe("REQ-11181: política de cambio, cancelación y reembolso", () => {
  it("REQ-11181: estándar = 100 % con 24 h o más; menos de 24 h, nada", () => {
    expect(reembolsoPct({ type: "standard", tiers: [] }, 25)).toBe(100);
    expect(reembolsoPct({ type: "standard", tiers: [] }, 23)).toBe(0);
  });
  it("REQ-11181: escalonada: el mejor escalón que se cumple", () => {
    const p = { type: "custom" as const, tiers };
    expect(reembolsoPct(p, 70 * 24)).toBe(100);
    expect(reembolsoPct(p, 40 * 24)).toBe(70);
    expect(reembolsoPct(p, 20 * 24)).toBe(50);
    expect(reembolsoPct(p, 5 * 24)).toBe(0);
    expect(reembolsoPct({ type: "none", tiers: [] }, 999)).toBe(0);
  });
  it("REQ-11181: dentro del plazo gratis procede cancelar (100 %) y cambiar", () => {
    const e = evaluarPolitica({ type: "standard", tiers: [] }, { date: "2026-12-20" }, ahora);
    expect(e.cancelar).toMatchObject({ procede: true, reembolsoPct: 100 });
    expect(e.cambiar.procede).toBe(true);
  });
  it("REQ-11181: escalón parcial: cancelar procede con su %, cambiar no", () => {
    const e = evaluarPolitica({ type: "custom", tiers }, { date: "2027-01-01" }, ahora);
    expect(e.cancelar).toMatchObject({ procede: true, reembolsoPct: 50 });
    expect(e.cambiar.procede).toBe(false);
  });
  it("REQ-11181: fuera de plazo no procede y trae el motivo para explicarlo", () => {
    const e = evaluarPolitica({ type: "standard", tiers: [] }, { date: "2026-12-11", time: "09:00" }, ahora);
    expect(e.cancelar.procede).toBe(false);
    expect(e.cancelar.motivo).toMatch(/ya no hay reembolso/);
    expect(evaluarPolitica({ type: "standard", tiers: [] }, { date: "2026-12-01" }, ahora).cancelar.motivo).toMatch(/ya pasó/);
  });
  it("REQ-11181: el texto de la política se puede repetir al cliente", () => {
    expect(textoPolitica({ type: "custom", tiers })).toMatch(/^100% de reembolso cancelando con 62 días/);
    expect(textoPolitica({ type: "none", tiers: [] })).toBe("Esta experiencia no es reembolsable.");
  });
  it("REQ-11182: retención: dentro del plazo ofrece cambio de fecha; fuera, no ofrece lo que el proveedor no da", () => {
    expect(evaluarPolitica({ type: "standard", tiers: [] }, { date: "2026-12-20" }, ahora).retencion).toMatch(/ofrécele cambiar de fecha sin costo/);
    expect(evaluarPolitica({ type: "custom", tiers }, { date: "2027-01-01" }, ahora).retencion).toMatch(/no ofrezcas un cambio sin costo/);
    expect(evaluarPolitica({ type: "none", tiers: [] }, { date: "2027-01-01" }, ahora).retencion).toMatch(/No hay reembolso ni cambio sin costo/);
  });
});
