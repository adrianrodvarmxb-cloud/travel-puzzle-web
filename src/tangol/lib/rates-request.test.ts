// REQ-10960: una sola forma de pedir GetTourRates en el sitio (USD e idioma del catálogo). npx vitest run src/tangol/lib/rates-request.test.ts
import { describe, expect, it } from "vitest";
import { TANGOL_RATES_CURRENCY, TANGOL_RATES_LANGUAGE, tangolRatesRequest } from "./rates-request";

describe("REQ-10960: petición de tarifas de Tangol compartida por la ficha y la página de reserva", () => {
  it("REQ-10960: por omisión pide USD (la moneda del sync, REQ-10510) y el idioma del catálogo; nunca la moneda «0» (ARS)", () => {
    expect(tangolRatesRequest({}, 2490)).toEqual({ tourId: 2490, languageCode: "0", currency: "USD" });
    expect(TANGOL_RATES_CURRENCY).toBe("USD");
    expect(TANGOL_RATES_LANGUAGE).toBe("0");
  });

  it("REQ-10960: las variables vacías o en blanco no cambian nada; con valor, mandan", () => {
    expect(tangolRatesRequest({ TANGOL_CURRENCY_CODE: " ", TANGOL_LANGUAGE_CODE: "" }, 7)).toEqual({ tourId: 7, languageCode: "0", currency: "USD" });
    expect(tangolRatesRequest({ TANGOL_CURRENCY_CODE: "1", TANGOL_LANGUAGE_CODE: "1" }, 7)).toEqual({ tourId: 7, languageCode: "1", currency: "1" });
  });
});
