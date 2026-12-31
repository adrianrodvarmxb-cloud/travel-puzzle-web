import { describe, it, expect, vi } from "vitest";
import { finalMXN, priceDisplay, toMXN } from "./lib/money";
import { getFxRates, parseBanxico } from "./fx";
import { chargeAmount } from "@/payments/lib/checkout";
import { stripeChargeMXN } from "@/ficha/lib/local-price";
import { mergeFxTables } from "@/fx/lib/frankfurter";

const rates = { USD: 18, EUR: 20, GBP: 25, date: "30/12/2026" };
const sinLibra = { USD: 18, EUR: 20, date: "30/12/2026" };
const serie = (idSerie: string, dato: string, titulo?: string) => ({ idSerie, titulo, datos: [{ fecha: "30/12/2026", dato }] });
const banxico = (...extra: object[]) => ({ bmx: { series: [serie("SF43718", "18"), serie("SF46410", "20"), ...extra] } });

describe("REQ-12452: cobro en pesos de precios en libras", () => {
  it("REQ-12452: lee la libra de Banxico y la pide en la misma consulta", async () => {
    expect(parseBanxico(banxico(serie("SF46407", "25.4", "Cotización de las divisas Libra esterlina")))?.GBP).toBe(25.4);
    const fetch = vi.fn(async (u: string) => (void u, new Response(JSON.stringify(banxico()))));
    await getFxRates({ token: "t", fetch, cache: { get: async () => null, put: async () => {} } });
    expect(fetch.mock.calls[0][0]).toContain("SF43718,SF46410,SF46407");
  });
  it("REQ-12452: sin libra, con N/E o con una serie que no es libra, USD y EUR siguen y no hay GBP", () => {
    for (const extra of [[], [serie("SF46407", "N/E", "Libra esterlina")], [serie("SF46407", "25.4", "Yen japonés")]]) {
      expect(parseBanxico(banxico(...extra))).toEqual(sinLibra);
    }
  });
  it("REQ-12452: si Banxico rechaza la consulta con la libra, USD y EUR se siguen leyendo", async () => {
    const fetch = vi.fn(async (u: string) => (u.includes("SF46407") ? new Response("{}", { status: 400 }) : new Response(JSON.stringify(banxico()))));
    expect(await getFxRates({ token: "t", fetch, cache: { get: async () => null, put: async () => {} } })).toEqual(sinLibra);
  });
  it("REQ-12452: pesos finales con 3 %, iguales en el sitio y en Stripe", () => {
    expect(finalMXN(100, "GBP", rates)).toBe(2575);
    expect(chargeAmount(100, "GBP", rates, 3)).toEqual({ centavos: 257500, fxRate: 25 });
    expect(stripeChargeMXN({ amount: 100, currency: "GBP" }, mergeFxTables(rates, null))).toBe(2575);
    expect(priceDisplay(100, "GBP", rates)?.main).toBe("MXN $2,575");
  });
  it("REQ-12452: sin tipo de cambio de la libra no se cobra ni se inventa un monto", () => {
    expect(finalMXN(100, "GBP", sinLibra)).toBeNull();
    expect(toMXN(100, "GBP", sinLibra)).toBeNull();
    expect(chargeAmount(100, "GBP", sinLibra, 3)).toBeNull();
    expect(priceDisplay(100, "GBP", sinLibra)?.main).toBe("GBP £100");
  });
});
