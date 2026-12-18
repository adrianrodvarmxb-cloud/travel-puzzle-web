/**
 * REQ-11206, REQ-11211 · Precio para Mila en pesos (MXN), el mismo que ve el cliente en el sitio y el que cobra Stripe.
 * - Lo cobra Travel Puzzle con Stripe (agencias, Tangol): pesos FINALES con el colchón de tipo de cambio incluido, sin
 *   «aprox.» ni línea aparte (PO, 11 dic 2026, opción A; como GetYourGuide y Booking).
 * - Lo cobra el proveedor en su moneda (FREETOUR, en EUR en su checkout, regla D4): pesos sin «unos» (REQ-11591),
 *   «Equivale a €X EUR» y el aviso de comisiones del banco.
 * Sin tipo de cambio, la moneda original. Puro; idioma fijo (INC-001).
 */
import { finalMXN, formatMoney, MOSTRAR_MONEDA_PROVEEDOR, providerCurrencyText, toMXN, type FxRates } from "@/trips/lib/money";
import { cobraElProveedor } from "@/tours/lib/price-label";
import type { FichaModel, FichaPrice } from "@/ficha/lib/model";

type Cur = "MXN" | "USD" | "EUR";
const T = {
  es: { per: "por persona", approx: "aprox.", provider: (c: string) => `se paga en ${c}; tu banco puede aplicar comisiones` },
  en: { per: "per person", approx: "approx.", provider: (c: string) => `paid in ${c}; your bank may add fees` },
} as const;
// REQ-11239 (PO, 11 dic 2026: «como lo hacen los referentes»): lo que cobra el proveedor en su moneda, dicho como GetYourGuide:
// «€25 por persona (unos $513 pesos; se cobra en euros y tu banco puede cobrar comisión)». Mismo dato y mismo aviso (D4),
// sin el «EUR €» repetido. El texto anterior queda en T.provider (oculto, reversible).
const MONEDA = { es: { EUR: "euros", USD: "dólares" }, en: { EUR: "euros", USD: "US dollars" } } as const;
const sinCodigo = (s: string) => s.replace(/^[A-Z]{3} /, "");
const PROVEEDOR_REFERENTE = {
  es: (orig: string, mxn: string | null, c: "EUR" | "USD") => `${orig} por persona (${mxn ? `unos ${mxn} pesos; ` : ""}se cobra en ${MONEDA.es[c]} y tu banco puede cobrar comisión)`,
  en: (orig: string, mxn: string | null, c: "EUR" | "USD") => `${orig} per person (${mxn ? `about ${mxn} MXN; ` : ""}charged in ${MONEDA.en[c]} and your bank may add a fee)`,
} as const;
// REQ-11591
const PROVEEDOR_AVISO = {
  es: (c: "EUR" | "USD") => `se cobra en ${MONEDA.es[c]} y tu banco puede cobrar comisión`,
  en: (c: "EUR" | "USD") => `charged in ${MONEDA.en[c]} and your bank may add a fee`,
} as const;
void PROVEEDOR_REFERENTE;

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
    // REQ-11591 (PO, 18 dic 2026: «unos $320 pesos» también es aproximado): mismos pesos que la tarjeta del sitio (REQ-11571),
    // sin «unos»/«about», con «Equivale a €X EUR» y el aviso del banco (D4). PROVEEDOR_REFERENTE queda oculto (reversible).
    if (mxn === null) return `${sinCodigo(original)} ${t.per} (${PROVEEDOR_AVISO[fmt](cur as "EUR" | "USD")})`;
    return `${formatMoney(mxn, "MXN", fmt)} ${t.per} · ${providerCurrencyText(original, fmt)} (${PROVEEDOR_AVISO[fmt](cur as "EUR" | "USD")})`;
  }
  const fin = finalMXN(amount, cur as Cur, rates);
  if (fin === null) return `${original} ${t.per}`;
  // PO, 16 dic 2026: los pesos finales y, al lado, la moneda del proveedor (con « · » para que la tarjeta de WhatsApp, que
  // corta en « (», muestre las dos).
  return `${formatMoney(fin, "MXN", fmt)} ${t.per}${MOSTRAR_MONEDA_PROVEEDOR ? ` · ${providerCurrencyText(original, fmt)}` : ""}`;
}

// REQ-11237 (PO, 11 dic 2026: «garantiza que sea como lo definimos y como lo hacen los referentes»): la ficha que ve Mila
// con TODOS sus precios (principal, opciones y adicionales) en los pesos finales que muestra el sitio y cobra Stripe.
// Antes solo se agregaba una línea en pesos y el resto seguía en USD, así que Mila citó «USD 435» y sumó «USD 870».
// Lo que cobra el proveedor en su moneda (FREETOUR) y sin tipo de cambio, igual que antes. Puro.
export function fichaEnPesosFinales(f: FichaModel, rates: FxRates | null, providerId?: string | null): FichaModel {
  if (!rates) return f;
  const conv = (p: FichaPrice | null): FichaPrice | null => {
    if (!p || !(p.amount > 0)) return p;
    const cur = String(p.currency).toUpperCase();
    if ((cur !== "USD" && cur !== "EUR") || cobraElProveedor(cur, providerId)) return p;
    const fin = finalMXN(p.amount, cur as Cur, rates);
    return fin === null ? p : { amount: fin, currency: "MXN", per: p.per };
  };
  return { ...f, price: conv(f.price), options: f.options.map((op) => ({ ...op, price: conv(op.price) })),
    ...(f.addons ? { addons: f.addons.map((a) => ({ ...a, price: conv(a.price) })) } : {}) };
}
