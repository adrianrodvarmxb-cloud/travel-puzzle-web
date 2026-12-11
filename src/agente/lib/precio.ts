/**
 * REQ-11206 · Precio para Mila en pesos (MXN), como Viator y GetYourGuide muestran la moneda del cliente.
 * Si el operador cobra en otra moneda (FREETOUR cobra en EUR, regla D4), va primero el aproximado en pesos con el FIX de
 * Banxico y al lado la moneda en que se cobra; sin tipo de cambio, la moneda original. Puro; idioma fijo (INC-001).
 */
import { formatMoney, toMXN, type FxRates } from "@/trips/lib/money";

type Cur = "MXN" | "USD" | "EUR";
const T = {
  es: { per: "por persona", approx: "aprox.", charged: "se cobra en" },
  en: { per: "per person", approx: "approx.", charged: "charged in" },
} as const;

// REQ-11206
export function precioAgente(amount: number, currency: string, rates: FxRates | null, lang: string): string | null {
  if (!(amount > 0)) return null;
  const t = lang === "en" ? T.en : T.es;
  const fmt = lang === "en" ? "en" : "es";
  const cur = String(currency ?? "").toUpperCase();
  if (cur !== "MXN" && cur !== "USD" && cur !== "EUR") {
    const n = new Intl.NumberFormat(fmt === "en" ? "en-US" : "es-MX", { maximumFractionDigits: 2 }).format(amount);
    return `${currency} ${n} ${t.per}`;
  }
  if (cur === "MXN") return `${formatMoney(Math.ceil(amount), "MXN", fmt)} ${t.per}`;
  const mxn = toMXN(amount, cur as Cur, rates);
  const original = formatMoney(amount, cur as Cur, fmt);
  return mxn === null ? `${original} ${t.per}` : `${formatMoney(mxn, "MXN", fmt)} ${t.approx} ${t.per} (${t.charged} ${original})`;
}
