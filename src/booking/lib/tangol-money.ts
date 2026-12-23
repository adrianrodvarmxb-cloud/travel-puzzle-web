/**
 * REQ-11324 · Pesos finales en los pasos de `/reservar/<slug>` de un tour de Tangol (regla del PO REQ-11211, 11-12-2026,
 * opción A: «precios finales en pesos con el 3 % incluido, el mismo monto en el sitio, en Mila y en Stripe, sin línea
 * aparte»). Puro: recibe la tarifa pública (USD, lo que manda Tangol), el FIX de Banxico y el idioma, y devuelve los
 * textos que pinta la página. La fórmula es la MISMA que cobra Stripe (`finalMXN` = `chargeAmount`, REQ-115/REQ-11211):
 * pesos = ceil(monto × FIX × (1 + STRIPE_FX_CUSHION_PCT/100)). Sin tipo de cambio no se inventa nada: se queda la
 * moneda del proveedor como hoy («USD 120») con la nota de que se paga en pesos al tipo de cambio del día.
 * Lo que NO cambia aquí: el total que viaja al cobro (campo oculto `total`) y la comparación de precio al re-cotizar
 * siguen en USD (`priceChanged`, G10 = A); Stripe convierte con la misma fórmula al abrir la retención.
 */
import { DESDE } from "@/trips/lib/copy-desde"; // REQ-11783
import { finalMXN, MOSTRAR_MONEDA_PROVEEDOR, providerCurrencyText, type FxRates } from "@/trips/lib/money";
import { formatAmount } from "@/ficha/lib/local-price";
import { providerPriceText } from "@/ficha/lib/readers/common";
import type { FichaLang, FichaPrice } from "@/ficha/lib/model";
import { calendarView, dayPrice, type CalendarViewModel } from "@/tours/lib/calendar-view";
import type { ProviderCalendar } from "@/tours/lib/provider-availability";
import type { QuoteLine, QuoteLineKind } from "./tangol-steps";

type StripeCurrency = "MXN" | "USD" | "EUR";
const STRIPE: readonly StripeCurrency[] = ["MXN", "USD", "EUR"];
const stripeCurrency = (c: string | null | undefined): StripeCurrency | null => ((STRIPE as readonly string[]).includes(c ?? "") ? (c as StripeCurrency) : null);

/** Pesos finales que cobra Stripe por ese monto; null si la moneda no se cobra aquí o no hay tipo de cambio. */
// REQ-11324
export function pesosFinales(amount: number, currency: string | null | undefined, fx: FxRates | null): number | null {
  const c = stripeCurrency(currency);
  if (!c || !Number.isFinite(amount)) return null;
  return finalMXN(amount, c, fx);
}

/** Texto del precio: «MXN $1,906» en pesos finales; sin conversión, como hoy («USD 100»); 0 o null, null. */
// REQ-11324
export function tangolPriceText(amount: number | null, currency: string | null, fx: FxRates | null, lang: string): string | null {
  if (amount === null || !(amount > 0)) return null;
  const mxn = pesosFinales(amount, currency, fx);
  return mxn === null ? dayPrice(amount, currency) : formatAmount(mxn, "MXN", lang);
}

/**
 * Encabezado de /reservar («Desde MXN $3,531 por persona»: es la opción más barata, la elegida puede costar más, REQ-11783): el precio de la ficha en pesos finales, la misma cifra que la ficha
 * y que Stripe retiene. Sin tipo de cambio, gratis o sin precio, queda el texto que ya traía. Puro.
 */
// REQ-11324
export function summaryPriceText(price: FichaPrice | null, fallback: string | null, fx: FxRates | null, lang: FichaLang): string | null {
  if (!price || !(price.amount > 0) || price.currency === "MXN") return fallback;
  const mxn = pesosFinales(price.amount, price.currency, fx);
  return mxn === null ? fallback : `${DESDE[lang]} ${providerPriceText({ ...price, amount: mxn, currency: "MXN" }, lang)}`;
}

/** «Equivale a $172 USD» junto a los pesos del encabezado del paso; null si no se convirtió o ya es MXN. */
// REQ-11458
export function summaryEquivalentText(price: FichaPrice | null, fx: FxRates | null, lang: FichaLang): string | null {
  if (!MOSTRAR_MONEDA_PROVEEDOR || !price || !(price.amount > 0) || price.currency === "MXN") return null;
  return pesosFinales(price.amount, price.currency, fx) === null ? null : providerCurrencyText(formatAmount(price.amount, price.currency, lang), lang);
}

const NOTE_FINAL: Record<string, string> = {
  es: "Precio final en pesos",
  en: "Final price in Mexican pesos",
  pt: "Preço final em pesos mexicanos",
  de: "Endpreis in mexikanischen Pesos",
  fr: "Prix final en pesos mexicains",
  it: "Prezzo finale in pesos messicani",
};
const NOTE_PAY: Record<string, string> = {
  es: "Pagadero en pesos al tipo de cambio del día",
  en: "Payable in Mexican pesos at the day's exchange rate",
  pt: "Pagável em pesos mexicanos ao câmbio do dia",
  de: "Zahlbar in mexikanischen Pesos zum Tageskurs",
  fr: "Payable en pesos mexicains au taux du jour",
  it: "Pagabile in pesos messicani al cambio del giorno",
};

export interface TangolQuoteView {
  /** true: líneas y total en pesos finales (lo que cobra Stripe). false: en la moneda del proveedor, sin tipo de cambio. */
  final: boolean;
  lines: { kind: QuoteLineKind; count: number; text: string }[];
  total: string;
  /** «Precio final en pesos» cuando se convirtió; la nota de pago en pesos cuando no; null si el proveedor ya cobra en MXN. */
  note: string | null;
  /** REQ-11458: «Equivale a $250 USD» del total, cuando se convirtió a pesos. */
  equivale: string | null;
}

/** La cotización en texto: cada línea y el total en pesos finales con la misma fórmula del cobro. */
// REQ-11324
export function tangolQuoteView(q: { lines: readonly QuoteLine[]; total: number; currency: string | null }, fx: FxRates | null, lang: string): TangolQuoteView {
  const final = pesosFinales(q.total, q.currency, fx) !== null;
  const texto = (amount: number): string => {
    if (final) return formatAmount(pesosFinales(amount, q.currency, fx) ?? 0, "MXN", lang);
    return dayPrice(amount, q.currency) ?? `${q.currency ?? ""} 0`.trim();
  };
  const note = q.currency === "MXN" ? null : final ? NOTE_FINAL[lang] ?? NOTE_FINAL.es : NOTE_PAY[lang] ?? NOTE_PAY.es;
  const equivale = MOSTRAR_MONEDA_PROVEEDOR && final && q.currency && q.currency !== "MXN" ? providerCurrencyText(formatAmount(q.total, q.currency, lang), lang) : null; // REQ-11458
  return { final, lines: q.lines.map((l) => ({ kind: l.kind, count: l.count, text: texto(l.subtotal) })), total: texto(q.total), note, equivale };
}

/** El calendario del paso de fecha con el «desde» de cada día en pesos finales; sin tipo de cambio, igual que hoy. */
// REQ-11324
export function calendarViewInPesos(cal: ProviderCalendar, fx: FxRates | null, lang: string): CalendarViewModel {
  if (pesosFinales(1, cal.currency, fx) === null) return calendarView(cal, lang);
  const enPesos: ProviderCalendar = {
    ...cal,
    currency: "MXN",
    months: cal.months.map((m) => ({ ...m, days: m.days.map((d) => ({ ...d, currency: "MXN", from: d.from === null ? null : pesosFinales(d.from, cal.currency, fx) })) })),
  };
  const view = calendarView(enPesos, lang);
  const desde = new Map(enPesos.months.flatMap((m) => m.days).map((d) => [d.date, d.from] as const));
  return {
    ...view,
    months: view.months.map((m) => ({ ...m, cells: m.cells.map((c) => (c && c.price !== null ? { ...c, price: tangolPriceText(desde.get(c.date) ?? null, "MXN", fx, lang) } : c)) })),
  };
}
