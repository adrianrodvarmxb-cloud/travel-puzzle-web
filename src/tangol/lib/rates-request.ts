/**
 * REQ-10960 · Una sola forma de pedirle `GetTourRates` a Tangol desde el sitio (ficha y página de reserva), igual
 * que el sync: moneda USD (REQ-10510; con la moneda «0» Tangol contesta en ARS, hallazgo del preview del 28-11-2026,
 * REQ-10959) e idioma del catálogo («0»), salvo que las variables `TANGOL_CURRENCY_CODE` / `TANGOL_LANGUAGE_CODE`
 * digan otra cosa. Puro: sin red, sin env global.
 */

export interface TangolRatesEnv {
  TANGOL_LANGUAGE_CODE?: string;
  TANGOL_CURRENCY_CODE?: string;
}

/** Moneda de la tarifa de Tangol en el sitio: la misma que pide el sync (`DEFAULT_RATES_CURRENCY`). */
export const TANGOL_RATES_CURRENCY = "USD";
/** Idioma del catálogo en Tangol («0»), el mismo del sync. */
export const TANGOL_RATES_LANGUAGE = "0";

// REQ-10960
export function tangolRatesRequest(env: TangolRatesEnv, externalId: number): { tourId: number; languageCode: string; currency: string } {
  return {
    tourId: externalId,
    languageCode: env.TANGOL_LANGUAGE_CODE?.trim() || TANGOL_RATES_LANGUAGE,
    currency: env.TANGOL_CURRENCY_CODE?.trim() || TANGOL_RATES_CURRENCY,
  };
}
