import { describe, it, expect } from "vitest";
import { optionPrice, toMXN, formatMoney, priceDisplay, finalMXN, fxCushionPct, FX_CUSHION_PCT_DEFAULT } from "./money";
import { chargeAmount } from "@/payments/lib/checkout";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const rates = { USD: 18.45, EUR: 20.1, date: "03/11/2026" };

describe("money", () => {
  it("convierte a pesos y redondea hacia arriba al peso", () => {
    expect(toMXN(100, "USD", rates)).toBe(1845);
    expect(toMXN(99.99, "EUR", rates)).toBe(2010);
    expect(toMXN(450, "MXN", rates)).toBe(450);
    expect(toMXN(100, "USD", null)).toBeNull();
  });
  it("formato con símbolo y separadores", () => {
    expect(formatMoney(45900, "MXN", "es")).toBe("MXN $45,900");
    expect(formatMoney(2490, "USD", "en")).toBe("USD $2,490");
    expect(formatMoney(1234.5, "EUR", "es")).toBe("EUR €1,234.50");
  });
  it("REQ-11211: precio principal en pesos FINALES con el 3 % de Stripe, sin la moneda original al lado (opción A)", () => {
    expect(priceDisplay(2490, "USD", rates, "es")).toEqual({ main: "MXN $47,319", original: "Equivale a $2,490 USD", rateNote: "Precio final en pesos" });
    expect(priceDisplay(450, "MXN", rates, "es")).toEqual({ main: "MXN $450", original: null, rateNote: null });
    expect(priceDisplay(2490, "USD", null, "es")).toEqual({ main: "USD $2,490", original: null, rateNote: "Pagadero en pesos al tipo de cambio del día" });
    expect(priceDisplay(null, "USD", rates, "es")).toBeNull();
  });
});

describe("REQ-112 precio de opciones en moneda original", () => {
  const fx = { USD: 18.2, EUR: 20, date: "2026-11-05" };
  it("REQ-112: USD primero y pesos aproximados al lado", () => {
    expect(optionPrice(3684, "USD", fx, "es")).toBe("USD $3,684 (MXN $69,061)" /* REQ-11458: con el 3 % y sin «aprox.» */);
    expect(optionPrice(3684, "USD", fx, "en")).toBe("USD $3,684 (MXN $69,061)");
  });
  it("REQ-112: sin tipo de cambio solo la moneda original; en pesos, solo pesos", () => {
    expect(optionPrice(3684, "USD", null, "es")).toBe("USD $3,684");
    expect(optionPrice(1500, "MXN", fx, "es")).toBe("MXN $1,500");
  });
});

describe("REQ-11211: una sola fórmula para el precio final en pesos (sitio, Mila y Stripe)", () => {
  const fx = { USD: 18, EUR: 20.5, date: "10/12/2026" };
  it("REQ-11211: finalMXN = monto × FIX × 1.03 hacia arriba; MXN sin cambio; sin tipo de cambio, null", () => {
    expect(finalMXN(98, "USD", fx)).toBe(1817);
    expect(finalMXN(25, "EUR", fx)).toBe(528);
    expect(finalMXN(1431.2, "MXN", fx)).toBe(1432);
    expect(finalMXN(98, "USD", null)).toBeNull();
  });
  it("REQ-11211: coincide con lo que cobra Stripe (chargeAmount) en varios montos", () => {
    for (const [a, c] of [[98, "USD"], [25, "EUR"], [2490, "USD"], [133.33, "EUR"], [7.5, "USD"]] as const) {
      expect(finalMXN(a, c, fx, 3)! * 100).toBe(chargeAmount(a, c, fx, 3)!.centavos);
    }
  });
  it("REQ-11211: fxCushionPct sigue la regla del cobro (0–20; si no, 3)", () => {
    expect(fxCushionPct("3")).toBe(3);
    expect(fxCushionPct(undefined)).toBe(3);
    expect(fxCushionPct("25")).toBe(3);
    expect(fxCushionPct("0")).toBe(0);
  });
  it("REQ-11211: el colchón del sitio es el mismo que wrangler.jsonc da a Stripe", () => {
    const w = readFileSync(join(process.cwd(), "wrangler.jsonc"), "utf8");
    const m = w.match(/"STRIPE_FX_CUSHION_PCT":\s*"([^"]+)"/);
    expect(m && fxCushionPct(m[1])).toBe(FX_CUSHION_PCT_DEFAULT);
  });
});
