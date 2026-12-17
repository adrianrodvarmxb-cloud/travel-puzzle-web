/**
 * Precio de un tour de pago en la ficha (FREETOUR, regla D4): todos los cobros son en EUR, la conversión a
 * pesos es aproximada y puede haber comisiones del banco. Puro; se calcula en el servidor con idioma fijo
 * (INC-001) y el cliente solo pinta los textos.
 */
import { FREE_TOUR_LABEL } from "./notice"; // REQ-11250
import { finalMXN, formatMoney, MOSTRAR_MONEDA_PROVEEDOR, providerCurrencyText, toMXN, type FxRates } from "@/trips/lib/money";

export interface TourPriceLabel {
  /** El precio con el que se calculó (el cliente solo lo usa si coincide con el del tour). */
  amount: number;
  main: string;
  approx: string | null;
  note: string;
}

const T: Record<"es" | "en", { approx: string; note: (approx: boolean) => string }> = {
  es: { approx: "aprox.", note: (a) => (a ? "Se cobra en EUR; la conversión a pesos es aproximada y tu banco puede aplicar comisiones." : "Se cobra en EUR; tu banco puede aplicar comisiones.") },
  en: { approx: "approx.", note: (a) => (a ? "Charged in EUR; the peso conversion is approximate and your bank may add fees." : "Charged in EUR; your bank may add fees.") },
};

/**
 * REQ-11211: ¿lo cobra el proveedor en su moneda (FREETOUR, en su propio checkout) o Travel Puzzle con Stripe en pesos?
 * Con el proveedor a la mano manda él; sin él, en la tabla Tour hoy EUR = FREETOUR y USD = Tangol (D1, 11 dic 2026).
 */
export function cobraElProveedor(currency: string, providerId?: string | null): boolean {
  const p = (providerId ?? "").trim().toLowerCase();
  return p ? p === "freetour" : currency === "EUR";
}

const PAY_DAY: Record<"es" | "en", string> = { es: "Pagadero en pesos al tipo de cambio del día.", en: "Payable in Mexican pesos at the day's exchange rate." };

// REQ-170, REQ-11211
export function tourPriceLabel(price: number, currency: string, rates: FxRates | null, lang: string, o: { providerId?: string | null } = {}): TourPriceLabel | null {
  if (!Number.isFinite(price) || price <= 0) return null;
  if (currency !== "EUR" && currency !== "USD") return null;
  const t = lang === "es" ? T.es : T.en;
  const fmt = lang === "es" ? "es" : "en";
  if (!cobraElProveedor(currency, o.providerId)) {
    // REQ-11211 (PO, opción A): se cobra con Stripe en pesos → el precio final en pesos, sin «aprox.» ni línea aparte.
    const fin = finalMXN(price, currency, rates);
    return fin === null ? { amount: price, main: formatMoney(price, currency, fmt), approx: null, note: PAY_DAY[fmt] } : { amount: price, main: formatMoney(fin, "MXN", fmt), approx: MOSTRAR_MONEDA_PROVEEDOR ? providerCurrencyText(formatMoney(price, currency, fmt), fmt) : null, note: "" }; // PO 16 dic: + moneda del proveedor
  }
  const mxn = toMXN(price, currency, rates);
  const approx = mxn === null ? null : `${t.approx} ${formatMoney(mxn, "MXN", fmt)}`;
  const note = currency === "EUR" ? t.note(approx !== null) : (approx ? (lang === "es" ? "La conversión a pesos es aproximada." : "The peso conversion is approximate.") : "");
  return { amount: price, main: formatMoney(price, currency, fmt), approx, note };
}

export interface CardPriceInput { kind: "free" | "paid" | "own"; isFreeTour: boolean; price: number; currency: string; priceLabel?: string | null; providerId?: string | null }

/** REQ-170: precio de la tarjeta en la lista de ciudad (servidor, idioma fijo «es»). Igual que hoy salvo el MXN aproximado. */
export function cardPrice(t: CardPriceInput, rates: FxRates | null): { main: string; approx: string | null } {
  if (t.kind === "own") return { main: t.priceLabel ?? "A cotizar", approx: null };
  if (t.isFreeTour) return { main: FREE_TOUR_LABEL, approx: null }; // REQ-11250
  const label = tourPriceLabel(t.price, t.currency, rates, "es", { providerId: t.providerId });
  if (!label) return { main: `Desde ${t.currency} ${Number.isInteger(t.price) ? t.price : t.price.toFixed(2)}`, approx: null };
  return { main: `Desde ${label.main}`, approx: label.approx };
}

export type CardPriceLabels = Record<string, { main: string; approx: string | null }>;

/** REQ-170: etiquetas de precio por id para tarjetas de cliente (/tours, destacadas del inicio); se arman en el servidor (INC-001). */
export function priceLabelsFor(items: readonly { id: string; price: number | string | null | undefined; currency: string | null | undefined; providerId?: string | null }[], rates: FxRates | null, lang: string): CardPriceLabels {
  const out: CardPriceLabels = {};
  for (const it of items) {
    const label = tourPriceLabel(Number(it.price ?? 0), String(it.currency ?? ""), rates, lang, { providerId: it.providerId }); // REQ-11211
    if (label) out[it.id] = { main: label.main, approx: label.approx };
  }
  return out;
}
