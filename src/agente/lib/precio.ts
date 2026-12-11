/**
 * REQ-11206, REQ-11211 · Precio para Mila en pesos (MXN), el mismo que ve el cliente en el sitio y el que cobra Stripe.
 * - Lo cobra Travel Puzzle con Stripe (agencias, Tangol): pesos FINALES con el colchón de tipo de cambio incluido, sin
 *   «aprox.» ni línea aparte (PO, 11 dic 2026, opción A; como GetYourGuide y Booking).
 * - Lo cobra el proveedor en su moneda (FREETOUR, en EUR en su checkout, regla D4): la moneda original primero y los
 *   pesos como aproximados, con el aviso de comisiones del banco.
 * Sin tipo de cambio, la moneda original. Puro; idioma fijo (INC-001).
 */
import { finalMXN, formatMoney, toMXN, type FxRates } from "@/trips/lib/money";
import { cobraElProveedor } from "@/tours/lib/price-label";

type Cur = "MXN" | "USD" | "EUR";
const T = {
  es: { per: "por persona", approx: "aprox.", provider: (c: string) => `se paga en ${c}; tu banco puede aplicar comisiones` },
  en: { per: "per person", approx: "approx.", provider: (c: string) => `paid in ${c}; your bank may add fees` },
} as const;

// REQ-11206, REQ-11211
export function precioAgente(amount: number, currency: string, rates: FxRates | null, lang: string, o: { providerId?: string | null } = {}): string | null {
  if (!(amount > 0)) return null;
  const t = lang === "en" ? T.en : T.es;
  const fmt = lang === "en" ? "en" : "es";
  const cur = String(currency ?? "").toUpperCase();
  if (cur !== "MXN" && cur !== "USD" && cur !== "EUR") {
    const n = new Intl.NumberFormat(fmt === "en" ? "en-US" : "es-MX", { maximumFractionDigits: 2 }).format(amount);
    return `${currency} ${n} ${t.per}`;
  }
  if (cur === "MXN") return `${formatMoney(Math.ceil(amount), "MXN", fmt)} ${t.per}`;
  const original = formatMoney(amount, cur as Cur, fmt);
  if (cobraElProveedor(cur, o.providerId)) {
    const mxn = toMXN(amount, cur as Cur, rates);
    return mxn === null ? `${original} ${t.per} (${t.provider(cur)})` : `${original} ${t.per} (${t.approx} ${formatMoney(mxn, "MXN", fmt)}; ${t.provider(cur)})`;
  }
  const fin = finalMXN(amount, cur as Cur, rates);
  return fin === null ? `${original} ${t.per}` : `${formatMoney(fin, "MXN", fmt)} ${t.per}`;
}
