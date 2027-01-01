/** Precios en pesos con la moneda original (gate E) y tipo de cambio FIX de Banxico (gate N). Puro. */
// REQ-12452: la libra es opcional; sin su serie de Banxico no se convierte ni se cobra en libras.
export interface FxRates { USD: number; EUR: number; GBP?: number; date: string }
type Cur = "MXN" | "USD" | "EUR" | "GBP";

const SYMBOL: Record<Cur, string> = { MXN: "$", USD: "$", EUR: "€", GBP: "£" };

export function toMXN(amount: number, currency: Cur, rates: FxRates | null): number | null {
  if (currency === "MXN") return Math.ceil(amount);
  const rate = rates?.[currency];
  if (!rate) return null;
  return Math.ceil(amount * rate);
}

/**
 * REQ-11211 (PO, 11 dic 2026, opción A): el colchón de tipo de cambio de Stripe (STRIPE_FX_CUSHION_PCT) va DENTRO del
 * precio que ve el cliente: sitio, Mila y Stripe dan el mismo monto final en pesos, fijado al reservar (como GYG/Booking).
 * Debe coincidir con wrangler.jsonc (lo revisa money.test.ts).
 */
export const FX_CUSHION_PCT_DEFAULT = 3;

/** REQ-11211: misma regla que el cobro (finito, 0–20; si no, 3). */
export function fxCushionPct(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= 20 ? n : FX_CUSHION_PCT_DEFAULT;
}

/** REQ-11211: pesos finales = monto × FIX × (1 + colchón), hacia arriba. La MISMA fórmula que cobra Stripe (chargeAmount). */
export function finalMXN(amount: number, currency: Cur, rates: FxRates | null, cushionPct = FX_CUSHION_PCT_DEFAULT): number | null {
  if (currency === "MXN") return Math.ceil(amount);
  const rate = rates?.[currency];
  if (!rate) return null; // REQ-12452
  return Math.ceil(Number((amount * rate * (1 + cushionPct / 100)).toFixed(6)));
}

// REQ-11233: un formateador por idioma y tipo de monto, reutilizado (crear uno por llamada costaba segundos de CPU al
// buscar entre ~10 mil tours para Mila). Mismo texto que `toLocaleString` con esas opciones.
const FORMATEADORES = new Map<string, Intl.NumberFormat>();
const formateador = (locale: string, whole: boolean): Intl.NumberFormat => {
  const k = `${locale}|${whole ? 1 : 0}`;
  let f = FORMATEADORES.get(k);
  if (!f) { f = new Intl.NumberFormat(locale, { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }); FORMATEADORES.set(k, f); }
  return f;
};

export function formatMoney(amount: number, currency: Cur, lang = "es"): string {
  const whole = Number.isInteger(amount);
  const n = formateador(lang === "es" ? "es-MX" : "en-US", whole).format(amount); // REQ-11233
  return `${currency} ${SYMBOL[currency]}${n}`;
}

const NOTE: Record<string, { fix: string; pay: string; final: string }> = {
  es: { fix: "Tipo de cambio FIX Banxico", pay: "Pagadero en pesos", final: "Precio final en pesos" },
  en: { fix: "Banxico FIX exchange rate", pay: "Payable in Mexican pesos", final: "Final price in Mexican pesos" },
  pt: { fix: "Câmbio FIX Banxico", pay: "Pagável em pesos mexicanos", final: "Preço final em pesos mexicanos" },
  de: { fix: "Banxico-FIX-Wechselkurs", pay: "Zahlbar in mexikanischen Pesos", final: "Endpreis in mexikanischen Pesos" },
  fr: { fix: "Taux de change FIX Banxico", pay: "Payable en pesos mexicains", final: "Prix final en pesos mexicains" },
  it: { fix: "Cambio FIX Banxico", pay: "Pagabile in pesos messicani", final: "Prezzo finale in pesos messicani" },
};

/**
 * PO, 16 dic 2026 (hilo «Aplicar correcciones globales de la ficha de Extime»: «El precio debe aparecer en la moneda que
 * cobra el proveedor y en pesos con las reglas que definimos»; folio pendiente por el congelamiento, se asigna el 21 dic).
 * Cambia la opción A del 11 dic (REQ-11211) solo en lo que se muestra: los pesos siguen siendo los finales (FIX + colchón),
 * los mismos del sitio, Mila y Stripe; al lado va el precio en la moneda del proveedor, como la línea «en la moneda de
 * la propiedad» de Booking. false regresa a solo pesos (reversible).
 */
export const MOSTRAR_MONEDA_PROVEEDOR = true;
// PO, 16 dic 2026 (20:43 CDMX): «Equivale a €84 EUR», sin decir «del proveedor» (al operador se le nombra una sola vez).
const EQUIVALE: Record<string, string> = { es: "Equivale a", en: "Equivalent to", pt: "Equivale a", fr: "Équivaut à", de: "Entspricht", it: "Equivale a" };
// REQ-11458
/** «Equivale a €84 EUR» a partir del monto ya formateado («EUR €84»), sin `Intl` aquí. */
export function providerCurrencyText(formatted: string, lang = "es"): string {
  const m = /^([A-Z]{3})\s+(.+)$/.exec(formatted.trim());
  const amount = m ? `${m[2]} ${m[1]}` : formatted.trim();
  return `${EQUIVALE[lang] ?? EQUIVALE.en} ${amount}`;
}
/** ¿Es la línea de la moneda del proveedor (y no «aprox. …»)? Para que las tarjetas la pongan abajo en chico. */
export function isProviderCurrencyText(s: string | null | undefined): boolean {
  return !!s && Object.values(EQUIVALE).some((p) => s.startsWith(`${p} `));
}

/** REQ-11211: true = pesos finales con el colchón (opción A). false regresa a pesos al FIX con la moneda original al lado. */
export const PRECIO_FINAL_MXN = true;

/** Lo que se muestra: pesos grande + original, o el original con la nota si no hay tipo de cambio. */
export function priceDisplay(amount: number | null, currency: Cur, rates: FxRates | null, lang = "es") {
  if (amount === null) return null;
  const note = NOTE[lang] ?? NOTE.en;
  if (currency === "MXN") return { main: formatMoney(Math.ceil(amount), "MXN", lang), original: null, rateNote: null };
  if (PRECIO_FINAL_MXN) { // REQ-11211
    const fin = finalMXN(amount, currency, rates);
    if (fin === null) return { main: formatMoney(amount, currency, lang), original: null, rateNote: note.pay };
    return { main: formatMoney(fin, "MXN", lang), original: MOSTRAR_MONEDA_PROVEEDOR ? providerCurrencyText(formatMoney(amount, currency, lang), lang) : null, rateNote: note.final };
  }
  const mxn = toMXN(amount, currency, rates);
  if (mxn === null || !rates) return { main: formatMoney(amount, currency, lang), original: null, rateNote: note.pay };
  return { main: formatMoney(mxn, "MXN", lang), original: formatMoney(amount, currency, lang), rateNote: `${note.fix} ${rates.date}: ${rates[currency]}` };
}

const APPROX: Record<string, string> = { es: "aprox.", en: "approx.", pt: "aprox.", de: "ca.", fr: "env.", it: "circa" };

/** REQ-112: en «Opciones y precios» manda la moneda original del operador; los pesos van al lado como aproximados. */
export function optionPrice(amount: number, currency: Cur, rates: FxRates | null, lang = "es"): string {
  const original = formatMoney(amount, currency, lang);
  if (currency === "MXN") return original;
  const mxn = finalMXN(amount, currency, rates); // REQ-11458: con el 3 %
  return mxn === null ? original : `${original} (${formatMoney(mxn, "MXN", lang)})` /* REQ-11458: sin «aprox.» */;
}

/**
 * REQ-11374: el estimado del formulario de la ficha en pesos finales (misma regla que la ficha y Stripe) y su nota; la del
 * asesor («Tu asesor confirma precio…») solo cuando no hay retención en tarjeta. Puro, sin Intl de idioma libre.
 */
export function estimadoFormulario(amount: number, currency: Cur, rates: FxRates | null, lang: string, o: { cardHold: boolean; asesorNote: string }) {
  const pd = priceDisplay(amount, currency, rates, lang);
  return { main: pd?.main ?? "", note: [pd?.original /* REQ-11458: moneda del proveedor */, pd?.rateNote, o.cardHold ? null : o.asesorNote].filter(Boolean).join(" · ") };
}
