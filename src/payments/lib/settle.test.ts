import { describe, it, expect } from "vitest";
import { decideCapture, precioCambio, PO_APPROVAL_CENTAVOS, type HeldRequest, type ProviderConfirmation } from "./settle";

const held: HeldRequest = { date: "2026-12-10", adults: 2, children: 1, infants: 0, amount: 1500, currency: "USD", heldCentavos: 780000 };
const conf: ProviderConfirmation = { date: "2026-12-10", adults: 2, children: 1, infants: 0, amount: 1500, currency: "USD" };

describe("decideCapture", () => {
  it("REQ-3483: el tope para pedir OK al PO es $20,000 MXN", () => {
    expect(PO_APPROVAL_CENTAVOS).toBe(2_000_000);
  });
  it("REQ-3483: misma fecha, personas y precio, y menos de $20,000 → cobra sola", () => {
    expect(decideCapture(held, conf, false)).toEqual({ action: "capture" });
  });
  it("REQ-3483: fecha distinta → pide OK al PO", () => {
    expect(decideCapture(held, { ...conf, date: "2026-12-11" }, false)).toEqual({ action: "needs_po", reasons: ["date_changed"] });
  });
  it("REQ-3483: personas distintas (adultos, niños o infantes) → pide OK al PO", () => {
    expect(decideCapture(held, { ...conf, adults: 3 }, false)).toEqual({ action: "needs_po", reasons: ["people_changed"] });
    expect(decideCapture(held, { ...conf, children: 0 }, false).action).toBe("needs_po");
    expect(decideCapture(held, { ...conf, infants: 1 }, false).action).toBe("needs_po");
  });
  it("REQ-3483: precio o moneda distintos → pide OK al PO", () => {
    expect(decideCapture(held, { ...conf, amount: 1600 }, false)).toEqual({ action: "needs_po", reasons: ["price_changed"] });
    expect(decideCapture(held, { ...conf, currency: "EUR" }, false).action).toBe("needs_po");
  });
  it("REQ-3483: confirmación ambigua → pide OK al PO aunque todo coincida", () => {
    expect(decideCapture(held, { ...conf, ambiguous: true }, false)).toEqual({ action: "needs_po", reasons: ["ambiguous"] });
  });
  it("REQ-3483: $20,000 MXN o más pide OK al PO aunque todo coincida; $19,999.99 no", () => {
    expect(decideCapture({ ...held, heldCentavos: 2_000_000 }, conf, false)).toEqual({ action: "needs_po", reasons: ["amount_over_limit"] });
    expect(decideCapture({ ...held, heldCentavos: 1_999_999 }, conf, false)).toEqual({ action: "capture" });
  });
  it("REQ-3483: junta todos los motivos", () => {
    const r = decideCapture({ ...held, heldCentavos: 2_500_000 }, { ...conf, date: "2026-12-12", amount: 1 }, false);
    expect(r).toEqual({ action: "needs_po", reasons: ["date_changed", "price_changed", "amount_over_limit"] });
  });
  it("REQ-3483: con el OK del PO cobra aunque haya motivos", () => {
    expect(decideCapture({ ...held, heldCentavos: 2_500_000 }, { ...conf, date: "2026-12-12" }, true)).toEqual({ action: "capture" });
  });
});

describe("REQ-11321: tolerancia de precio al cobrar (el cliente paga lo cotizado)", () => {
  it("REQ-11321: USD 15 cotizados contra 14.99 confirmados por Tangol → cobra sola", () => {
    expect(decideCapture({ ...held, amount: 15 }, { ...conf, amount: 14.99 }, false)).toEqual({ action: "capture" });
    expect(precioCambio({ amount: 15, currency: "USD" }, { amount: 14.99, currency: "USD" })).toBe(false);
  });
  it("REQ-11321: diferencia de hasta 1 % o 1 unidad (lo mayor) en cualquier sentido → cobra; mayor → OK del PO (auditoría REQ-11322)", () => {
    // Casos reales de la auditoría del 12-12-2026: Tangol más caro por centavos y más barato por centavos.
    expect(precioCambio({ amount: 105, currency: "USD" }, { amount: 105.04, currency: "USD" })).toBe(false);
    expect(precioCambio({ amount: 465, currency: "USD" }, { amount: 465.75, currency: "USD" })).toBe(false);
    expect(precioCambio({ amount: 153, currency: "USD" }, { amount: 151.64, currency: "USD" })).toBe(false);
    expect(precioCambio({ amount: 1598, currency: "USD" }, { amount: 1598.13, currency: "USD" })).toBe(false);
    // Límites: 1 % de 1500 = 15; 1 unidad manda cuando el 1 % es menor.
    expect(precioCambio({ amount: 1500, currency: "USD" }, { amount: 1485, currency: "USD" })).toBe(false);
    expect(precioCambio({ amount: 1500, currency: "USD" }, { amount: 1484.99, currency: "USD" })).toBe(true);
    expect(precioCambio({ amount: 1500, currency: "USD" }, { amount: 1515.01, currency: "USD" })).toBe(true);
    expect(precioCambio({ amount: 20, currency: "USD" }, { amount: 21, currency: "USD" })).toBe(false);
    expect(precioCambio({ amount: 20, currency: "USD" }, { amount: 21.01, currency: "USD" })).toBe(true);
    expect(precioCambio({ amount: 20, currency: "USD" }, { amount: 18.99, currency: "USD" })).toBe(true);
  });
  it("REQ-11321: otra moneda o diferencia grande → OK del PO, como antes", () => {
    expect(precioCambio({ amount: 15, currency: "USD" }, { amount: 15, currency: "EUR" })).toBe(true);
    expect(decideCapture(held, { ...conf, amount: 1600 }, false)).toEqual({ action: "needs_po", reasons: ["price_changed"] });
  });
});
