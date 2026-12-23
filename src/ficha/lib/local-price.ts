/**
 * REQ-10823 · Ficha única, ola 6 (plan §2: `lib/local-price.ts`). Decisión 32 (REQ-10610, PO 14-11-2026): «Primero la
 * moneda local del visitante según su país; después la del proveedor». Plan §4: «Moneda del visitante, luego la del
 * proveedor; siempre dice la moneda del cargo; sin dato de cambio no convierte».
 * - El país del visitante llega por parámetro (lo lee el borde, `src/geo/lib/visitor-country.ts` en la ola 9); aquí
 *   solo se traduce a moneda. País desconocido → moneda del proveedor.
 * - La tabla de cambio llega por parámetro (Banxico hoy; Frankfurter/BCE en la ola 9, REQ-10767) con su base; sin
 *   tasa para alguna de las dos monedas no se convierte y se muestra el precio del proveedor.
 * - Lo convertido es aproximado y se redondea hacia arriba; la moneda del cargo siempre se dice (REQ-10767: conversión
 *   «aproximada»). Nunca neto ni margen: el precio que entra ya es el público.
 * - Sin `Intl` (INC-001): formato propio. Puro.
 */
import type { FichaLang, FichaPrice } from "./model";
import { FX_CUSHION_PCT_DEFAULT, MOSTRAR_MONEDA_PROVEEDOR, providerCurrencyText } from "@/trips/lib/money";

export interface FxTable { base: string; date: string; rates: Record<string, number> }

export interface LocalPrice {
  shown: { amount: number; currency: string; approx: boolean };
  /** Lo que de verdad se cobra; null si es gratis. */
  charge: { amount: number; currency: string } | null;
  text: string;
  /** REQ-11148: nota chica bajo el precio convertido (moneda del cargo y tipo de cambio); solo cuando se convierte. */
  note?: string;
}

/** Moneda por país del visitante (ISO 3166-1 alfa-2 → ISO 4217). Solo países con moneda propia conocida. */
const CURRENCY_BY_COUNTRY: Record<string, string> = {
  MX: "MXN", US: "USD", CA: "CAD", GB: "GBP", CH: "CHF", JP: "JPY", CN: "CNY", AU: "AUD", NZ: "NZD",
  AR: "ARS", BR: "BRL", CL: "CLP", CO: "COP", PE: "PEN", UY: "UYU", PY: "PYG", BO: "BOB", EC: "USD", PA: "USD",
  CR: "CRC", GT: "GTQ", DO: "DOP", IN: "INR", KR: "KRW", SG: "SGD", MY: "MYR", TH: "THB", ID: "IDR", PH: "PHP",
  VN: "VND", TR: "TRY", ZA: "ZAR", EG: "EGP", MA: "MAD", AE: "AED", IL: "ILS", NO: "NOK", SE: "SEK", DK: "DKK",
  PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON",
  // Zona euro
  DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", PT: "EUR", NL: "EUR", BE: "EUR", AT: "EUR", IE: "EUR", FI: "EUR",
  GR: "EUR", LU: "EUR", SK: "EUR", SI: "EUR", EE: "EUR", LV: "EUR", LT: "EUR", HR: "EUR", MT: "EUR", CY: "EUR",
};

// REQ-10823
export function visitorCurrency(countryCode: string | null | undefined): string | null {
  const c = (countryCode ?? "").trim().toUpperCase();
  return c ? CURRENCY_BY_COUNTRY[c] ?? null : null;
}

/** Convierte por la tabla (ambas monedas contra la base) a unidades enteras hacia arriba, como `toMXN`; null si falta una tasa. */
// REQ-10823
export function convert(amount: number, from: string, to: string, fx: FxTable | null): number | null {
  if (from === to) return amount;
  if (!fx) return null;
  const rate = (c: string): number | null => (c === fx.base ? 1 : Number.isFinite(fx.rates[c]) && fx.rates[c] > 0 ? fx.rates[c] : null);
  const rf = rate(from), rt = rate(to);
  if (rf === null || rt === null) return null;
  // REQ-10874: sin ruido de coma flotante (100 × 1.1 = 110.00000000000001 no debe subir a 111).
  return Math.ceil(Number(((amount / rf) * rt).toFixed(6)));
}

const SYMBOL: Record<string, string> = { MXN: "$", USD: "$", ARS: "$", CLP: "$", COP: "$", UYU: "$", CAD: "$", AUD: "$", NZD: "$", SGD: "$", EUR: "€", GBP: "£", JPY: "¥", CNY: "¥", INR: "₹", KRW: "₩", BRL: "", CHF: "" };

/** «MXN $1,782» · miles con coma y hasta dos decimales, sin `Intl`. */
// REQ-10823
export function formatAmount(amount: number, currency: string, lang: FichaLang | string): string {
  void lang; // el separador es el mismo en todos los idiomas del sitio (coma de miles, punto decimal), como en la ficha de hoy
  const fixed = Number.isInteger(amount) ? String(amount) : (Math.round(amount * 100) / 100).toFixed(2);
  const [int, dec] = fixed.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sym = SYMBOL[currency] ?? "";
  return `${currency} ${sym}${grouped}${dec ? `.${dec}` : ""}`;
}

interface Copy { approx: string; charged: string; free: string; per: Record<FichaPrice["per"], string>; fxNote: (charge: string, shown: string) => string; final?: string; /** REQ-11458 */ cobroPesos: string; /** REQ-11458 */ masCambio: (pct: number) => string }
const COPY: Record<FichaLang, Copy> = {
  es: { approx: "aprox.", charged: "se cobra en", free: "Free tour" /* REQ-11250 */, per: { person: "por persona", group: "por grupo", total: "en total" }, fxNote: (ch, sh) => `Se cobra en ${ch}. El monto en ${sh} puede variar según el tipo de cambio.`, final: "Precio final en pesos", cobroPesos: "Se cobra en pesos", masCambio: (pct) => `+ ${pct} % de tipo de cambio` },
  en: { approx: "approx.", charged: "charged in", free: "Free tour" /* REQ-11250 */, per: { person: "per person", group: "per group", total: "in total" }, fxNote: (ch, sh) => `Charged in ${ch}. The ${sh} amount may vary with the exchange rate.`, final: "Final price in Mexican pesos", cobroPesos: "Charged in Mexican pesos", masCambio: (pct) => `+ ${pct} % exchange rate` },
  pt: { approx: "aprox.", charged: "cobrado em", free: "Free tour" /* REQ-11250 */, per: { person: "por pessoa", group: "por grupo", total: "no total" }, fxNote: (ch, sh) => `Cobrado em ${ch}. O valor em ${sh} pode variar conforme o câmbio.`, final: "Preço final em pesos mexicanos", cobroPesos: "Cobrado em pesos mexicanos", masCambio: (pct) => `+ ${pct} % de câmbio` },
  fr: { approx: "env.", charged: "facturé en", free: "Free tour" /* REQ-11250 */, per: { person: "par personne", group: "par groupe", total: "au total" }, fxNote: (ch, sh) => `Facturé en ${ch}. Le montant en ${sh} peut varier selon le taux de change.`, final: "Prix final en pesos mexicains", cobroPesos: "Facturé en pesos mexicains", masCambio: (pct) => `+ ${pct} % de taux de change` },
  de: { approx: "ca.", charged: "abgerechnet in", free: "Free tour" /* REQ-11250 */, per: { person: "pro Person", group: "pro Gruppe", total: "insgesamt" }, fxNote: (ch, sh) => `Abgerechnet in ${ch}. Der Betrag in ${sh} kann je nach Wechselkurs abweichen.`, final: "Endpreis in mexikanischen Pesos", cobroPesos: "Abgerechnet in mexikanischen Pesos", masCambio: (pct) => `+ ${pct} % Wechselkurs` },
  it: { approx: "circa", charged: "addebitato in", free: "Free tour" /* REQ-11250 */, per: { person: "a persona", group: "a gruppo", total: "in totale" }, fxNote: (ch, sh) => `Addebitato in ${ch}. L'importo in ${sh} può variare in base al cambio.`, final: "Prezzo finale in pesos messicani", cobroPesos: "Addebitato in pesos messicani", masCambio: (pct) => `+ ${pct} % di cambio` },
};

/** REQ-11458: «+ 3 % de tipo de cambio» en el idioma (lo usan también las tarjetas y el carrito). */
// REQ-11458
export function masCambioTexto(lang: FichaLang | string, pct = FX_CUSHION_PCT_DEFAULT): string {
  return (COPY[lang as FichaLang] ?? COPY.en).masCambio(pct);
}

/** REQ-11458: «USD $98» → «$98 USD» (el orden de «Equivale a $98 USD»). */
const amountFirst = (formatted: string): string => {
  const m = /^([A-Z]{3})\s+(.+)$/.exec(formatted.trim());
  return m ? `${m[2]} ${m[1]}` : formatted.trim();
};

/** Precio que ve el visitante: en su moneda si se puede convertir, si no en la del proveedor; siempre con la del cargo. */
// REQ-10823
export function localPrice(price: FichaPrice, ctx: Parameters<typeof precioLocal>[1]): LocalPrice {
  const p = precioLocal(price, ctx);
  // REQ-11925
  return price.from && price.amount > 0 ? { ...p, text: `${DESDE[ctx.lang] ?? DESDE.en} ${p.text}` } : p;
}

const DESDE: Record<FichaLang, string> = { es: "Desde", en: "From", pt: "A partir de", fr: "À partir de", de: "Ab", it: "Da" };

function precioLocal(price: FichaPrice, ctx: { visitorCountry: string | null | undefined; fx: FxTable | null; lang: FichaLang; /** REQ-11211: lo cobra Travel Puzzle con Stripe en pesos. */ cobroStripe?: boolean }): LocalPrice {
  const c = COPY[ctx.lang] ?? COPY.en;
  if (price.amount <= 0) return { shown: { amount: 0, currency: price.currency, approx: false }, charge: null, text: c.free };
  const target = visitorCurrency(ctx.visitorCountry);
  // REQ-11211 (PO, 11 dic 2026, opción A): si cobra Stripe, el cargo real es en pesos con el colchón: ese es el precio.
  const fin = ctx.cobroStripe && price.currency !== "MXN" ? stripeChargeMXN(price, ctx.fx) : null;
  if (fin !== null) {
    const charge = { amount: fin, currency: "MXN" };
    const mxnText = `${formatAmount(fin, "MXN", ctx.lang)} ${c.per[price.per]}`;
    const other = target && target !== "MXN" ? convert(fin, "MXN", target, ctx.fx) : null;
    // PO, 16 dic 2026: además de los pesos, el precio en la moneda que cobra el proveedor (va primero en la nota).
    const prov = MOSTRAR_MONEDA_PROVEEDOR ? providerCurrencyText(formatAmount(price.amount, price.currency, ctx.lang), ctx.lang) : null;
    if (target && other !== null) {
      // REQ-11458 (PO, 17-12-2026, opción C del PR #1352): fuera de México, la moneda del visitante (sale de los pesos
      // finales, así que ya trae el 3 %), la del proveedor y los pesos del cargo; sin «puede variar». Si las dos monedas
      // son la misma, «$98 USD + 3 % de tipo de cambio» explica por qué el precio grande es mayor.
      const cargo = `${c.cobroPesos}: ${formatAmount(fin, "MXN", ctx.lang)}`;
      const provAmount = amountFirst(formatAmount(price.amount, price.currency, ctx.lang));
      const prim = target === price.currency ? `${provAmount} ${c.masCambio(FX_CUSHION_PCT_DEFAULT)}` : prov;
      return { shown: { amount: other, currency: target, approx: true }, charge, text: `${formatAmount(other, target, ctx.lang)} ${c.per[price.per]}`, note: prim ? `${prim} · ${cargo}` : cargo };
    }
    const fin_ = c.final ?? COPY.es.final ?? "";
    return { shown: { amount: fin, currency: "MXN", approx: false }, charge, text: mxnText, note: prov ? `${prov} · ${fin_}` : fin_ };
  }
  const charge = { amount: price.amount, currency: price.currency };
  // REQ-10874 / REQ-10767: la moneda del visitante; si no hay tasa para ella, USD; si tampoco, la del proveedor.
  const candidates = target ? [target, "USD"] : [];
  for (const cur of candidates) {
    if (cur === price.currency) break;
    const converted = convert(price.amount, price.currency, cur, ctx.fx);
    if (converted !== null) {
      const shownAmount = Math.ceil(converted);
      return {
        shown: { amount: shownAmount, currency: cur, approx: true },
        charge,
        // REQ-11148: sin «aprox.»; la moneda del cargo y el tipo de cambio van en la nota (como los referentes).
        text: `${formatAmount(shownAmount, cur, ctx.lang)} ${c.per[price.per]}`,
        note: c.fxNote(formatAmount(price.amount, price.currency, ctx.lang), cur),
      };
    }
  }
  return {
    shown: { amount: price.amount, currency: price.currency, approx: false },
    charge,
    text: `${formatAmount(price.amount, price.currency, ctx.lang)} ${c.per[price.per]} · ${c.charged} ${price.currency}`,
  };
}

/**
 * REQ-11211: pesos que cobra Stripe = ceil(monto × FIX × (1 + colchón)), la misma fórmula que `finalMXN`/`chargeAmount`,
 * leída de la tabla de la ficha (base MXN con Banxico). null si falta una tasa.
 */
// REQ-11211
export function stripeChargeMXN(price: Pick<FichaPrice, "amount" | "currency">, fx: FxTable | null, cushionPct = FX_CUSHION_PCT_DEFAULT): number | null {
  if (price.currency === "MXN") return Math.ceil(price.amount);
  if (!fx) return null;
  const rate = (c: string): number | null => (c === fx.base ? 1 : Number.isFinite(fx.rates[c]) && fx.rates[c] > 0 ? fx.rates[c] : null);
  const rf = rate(price.currency), rt = rate("MXN");
  if (rf === null || rt === null) return null;
  return Math.ceil(Number(((price.amount / rf) * rt * (1 + cushionPct / 100)).toFixed(6)));
}

/** REQ-10874: ruta que la ficha le da al navegador para pedir su precio local (sin país: lo lee el borde en la ruta). */
// REQ-10874, REQ-11211 (`cobro=stripe`: el precio final en pesos)
export function localPriceUrl(price: FichaPrice, lang: FichaLang, o: { cobroStripe?: boolean } = {}): string {
  const p = new URLSearchParams({ amount: String(price.amount), currency: price.currency, per: price.per, lang });
  if (o.cobroStripe) p.set("cobro", "stripe");
  if (price.from) p.set("from", "1"); // REQ-11925
  return `/api/precio-local?${p.toString()}`;
}

/** Tabla de la ficha desde las tasas de Banxico (MXN por USD y por EUR): base MXN y cada moneda «por un peso». */
// REQ-10859
export function fxTableFromMxn(fx: { USD: number; EUR: number; date: string } | null | undefined): FxTable | null {
  if (!fx) return null;
  const rates: Record<string, number> = {};
  if (Number.isFinite(fx.USD) && fx.USD > 0) rates.USD = 1 / fx.USD;
  if (Number.isFinite(fx.EUR) && fx.EUR > 0) rates.EUR = 1 / fx.EUR;
  return { base: "MXN", date: fx.date, rates };
}
