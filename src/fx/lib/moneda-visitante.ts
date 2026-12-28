/**
 * REQ-11458 · Paso 2 de la regla del PO (17-12-2026: «el cliente siempre vea el costo del proveedor en la moneda que lo
 * cobre, y el costo en su moneda agregando el 3 % de cambio que ya definimos»). El HTML va en caché e igual para todos
 * (pesos finales + «Equivale a …» del proveedor); en el navegador, con la moneda del visitante que da
 * `/api/moneda-visitante`, los montos «MXN $…» de tarjetas, carrito y carruseles pasan a su moneda. Como los pesos ya
 * son los finales (FIX + 3 %), lo convertido ya trae el 3 %. México, país desconocido o sin tasa: no cambia nada.
 * Sin `Intl` (INC-001). Puro.
 */
import type { FxTable } from "@/ficha/lib/local-price";
import { cobroPesosTexto, formatAmount, visitorCurrency } from "@/ficha/lib/local-price";
import { isProviderCurrencyText } from "@/trips/lib/money";

export interface MonedaVisitante { code: string; perMxn: number }

// REQ-11458
export function monedaVisitante(country: string | null | undefined, fx: FxTable | null): MonedaVisitante | null {
  const code = visitorCurrency(country);
  if (!code || code === "MXN" || !fx || fx.base !== "MXN") return null;
  const perMxn = fx.rates[code];
  return Number.isFinite(perMxn) && perMxn > 0 ? { code, perMxn } : null;
}

const MXN_AMOUNT = /MXN \$(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/g;

/** «Desde MXN $1,849» → «Desde EUR €91» (hacia arriba). Sin moneda del visitante, igual. */
// REQ-11458
export function textoEnMonedaVisitante(text: string, m: MonedaVisitante | null): string {
  if (!m || !text) return text;
  return text.replace(MXN_AMOUNT, (_all, n: string) => formatAmount(Math.ceil(Number((Number(n.replace(/,/g, "")) * m.perMxn).toFixed(6))), m.code, "es"));
}

/**
 * Bajo un total que pasó a la moneda del visitante, los pesos que de verdad se cobran: «Se cobra en pesos: MXN $1,817»
 * (como la ficha). Con `aprox` (parte la cobra su operador en euros) son solo los pesos aproximados. Sin conversión, "".
 */
// REQ-11837
export function cobroEnPesos(text: string, m: MonedaVisitante | null, lang: string, aprox?: string): string {
  const mxn = m ? text.match(MXN_AMOUNT)?.[0] : undefined;
  return !mxn ? "" : aprox ? `${mxn} ${aprox}` : `${cobroPesosTexto(lang)}: ${mxn}`;
}

/**
 * La línea chica bajo el precio. «Equivale a $98 USD» (moneda del proveedor) se queda; si el visitante usa esa misma
 * moneda y el precio grande sale de pesos finales, pasa a «Se cobra en pesos: MXN $1,849» (REQ-11906, como la ficha).
 * Cualquier otra línea con pesos («aprox. MXN $642», FREETOUR) se convierte.
 */
// REQ-11458
export function lineaProveedor(sub: string, main: string, m: MonedaVisitante | null, lang: string): string {
  if (!m || !sub) return sub;
  if (isProviderCurrencyText(sub)) {
    return sub.trim().endsWith(` ${m.code}`) ? cobroEnPesos(main, m, lang) || sub : sub; // REQ-11906
  }
  return textoEnMonedaVisitante(sub, m);
}
