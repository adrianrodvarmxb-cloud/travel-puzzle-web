// REQ-10959: tarifas públicas de Tangol en vivo para el paso de reserva. npx vitest run src/booking/tangol-rates.test.ts
import { describe, expect, it, vi } from "vitest";
import type { TangolRates } from "@/tangol/lib/schemas";
import { loadTangolRates, tangolRatesCacheKey, tangolRatesRequest, type TangolRatesDeps } from "./tangol-rates";

const rates: TangolRates = { tourId: 7, currency: "USD", options: [], rates: [], blackouts: [], discarded: 0 };
const deps = (over: Partial<TangolRatesDeps>): TangolRatesDeps => ({
  getRates: async () => rates,
  cached: (_k, load) => load(),
  log: () => {},
  ...over,
});

describe("REQ-10959: carga de tarifas de Tangol para la página de reserva", () => {
  it("REQ-10959: sin pasarela (TANGOL_ENABLED apagado) no se llama a nadie y no hay tarifas", async () => {
    const cached = vi.fn();
    expect(await loadTangolRates(7, deps({ getRates: null, cached }))).toBeNull();
    expect(cached).not.toHaveBeenCalled();
  });

  it("REQ-10959: va por la caché compartida con una llave por tour y devuelve las tarifas tal cual (sin neto: ya las limpió parseTourRates)", async () => {
    const llaves: string[] = [];
    const out = await loadTangolRates(7, deps({ cached: (k, load) => { llaves.push(k); return load(); } }));
    expect(out).toEqual(rates);
    expect(llaves).toEqual([tangolRatesCacheKey(7)]);
    expect(tangolRatesCacheKey(7)).not.toBe(tangolRatesCacheKey(8));
  });

  it("REQ-10959: a Tangol se le piden las tarifas en USD (la moneda del sync, REQ-10510) y el idioma del catálogo; las variables pueden cambiarlo", () => {
    expect(tangolRatesRequest({}, 2490)).toEqual({ tourId: 2490, languageCode: "0", currency: "USD" });
    expect(tangolRatesRequest({ TANGOL_CURRENCY_CODE: " ", TANGOL_LANGUAGE_CODE: "" }, 2490).currency).toBe("USD");
    expect(tangolRatesRequest({ TANGOL_CURRENCY_CODE: "1", TANGOL_LANGUAGE_CODE: "1" }, 2490)).toEqual({ tourId: 2490, languageCode: "1", currency: "1" });
  });

  it("REQ-10959: si Tangol falla, la página sigue sin calendario (null) y el fallo queda registrado (regla 7)", async () => {
    const log = vi.fn();
    expect(await loadTangolRates(7, deps({ getRates: async () => { throw new Error("502"); }, log }))).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).toContain("7");
  });
});
