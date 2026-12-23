/**
 * Precio de un tour de pago en la ficha (FREETOUR, regla D4): todos los cobros son en EUR, la conversión a
 * pesos es aproximada y puede haber comisiones del banco. Puro; se calcula en el servidor con idioma fijo
 * (INC-001) y el cliente solo pinta los textos.
 */
import { textoGrupo } from "./grupo"; // REQ-11904
import { FREE_TOUR_LABEL } from "./notice"; // REQ-11250
import { finalMXN, formatMoney, MOSTRAR_MONEDA_PROVEEDOR, providerCurrencyText, toMXN, type FxRates } from "@/trips/lib/money";

export interface TourPriceLabel {
  /** El precio con el que se calculó (el cliente solo lo usa si coincide con el del tour). */
  amount: number;
  main: string;
  approx: string | null;
  note: string;
  /** REQ-11904 */
  grupo?: string | null;
}

type Lang6 = "es" | "en" | "pt" | "fr" | "it" | "de";
/** REQ-11427 REQ-11528: textos del precio en los 6 idiomas del sitio (antes pt/fr/it/de caían al inglés: «approx.»). */
const T: Record<Lang6, { approx: string; note: (approx: boolean) => string; approxOnly: string }> = {
  es: { approx: "aprox.", approxOnly: "La conversión a pesos es aproximada.", note: (a) => (a ? "Se cobra en EUR; la conversión a pesos es aproximada y tu banco puede aplicar comisiones." : "Se cobra en EUR; tu banco puede aplicar comisiones.") },
  en: { approx: "approx.", approxOnly: "The peso conversion is approximate.", note: (a) => (a ? "Charged in EUR; the peso conversion is approximate and your bank may add fees." : "Charged in EUR; your bank may add fees.") },
  pt: { approx: "aprox.", approxOnly: "A conversão para pesos é aproximada.", note: (a) => (a ? "Cobrado em EUR; a conversão para pesos é aproximada e seu banco pode cobrar tarifas." : "Cobrado em EUR; seu banco pode cobrar tarifas.") },
  fr: { approx: "env.", approxOnly: "La conversion en pesos est approximative.", note: (a) => (a ? "Facturé en EUR ; la conversion en pesos est approximative et votre banque peut appliquer des frais." : "Facturé en EUR ; votre banque peut appliquer des frais.") },
  it: { approx: "circa", approxOnly: "La conversione in pesos è approssimativa.", note: (a) => (a ? "Addebitato in EUR; la conversione in pesos è approssimativa e la tua banca può applicare commissioni." : "Addebitato in EUR; la tua banca può applicare commissioni.") },
  de: { approx: "ca.", approxOnly: "Die Umrechnung in Pesos ist ein Näherungswert.", note: (a) => (a ? "Abrechnung in EUR; die Umrechnung in Pesos ist ein Näherungswert und Ihre Bank kann Gebühren erheben." : "Abrechnung in EUR; Ihre Bank kann Gebühren erheben.") },
};
const lang6 = (lang: string): Lang6 => (lang in T ? (lang as Lang6) : "en");

/**
 * REQ-11211: ¿lo cobra el proveedor en su moneda (FREETOUR, en su propio checkout) o Travel Puzzle con Stripe en pesos?
 * Con el proveedor a la mano manda él; sin él, en la tabla Tour hoy EUR = FREETOUR y USD = Tangol (D1, 11 dic 2026).
 */
export function cobraElProveedor(currency: string, providerId?: string | null): boolean {
  const p = (providerId ?? "").trim().toLowerCase();
  return p ? p === "freetour" : currency === "EUR";
}

const PAY_DAY: Record<Lang6, string> = {
  es: "Pagadero en pesos al tipo de cambio del día.", en: "Payable in Mexican pesos at the day's exchange rate.",
  // REQ-11427 REQ-11528: mismo texto que la nota de money.ts en cada idioma.
  pt: "Pagável em pesos mexicanos ao câmbio do dia.", fr: "Payable en pesos mexicains au taux du jour.",
  it: "Pagabile in pesos messicani al cambio del giorno.", de: "Zahlbar in mexikanischen Pesos zum Tageskurs.",
};

// REQ-170, REQ-11211
export function tourPriceLabel(price: number, currency: string, rates: FxRates | null, lang: string, o: { providerId?: string | null; grupoMin?: number } = {}): TourPriceLabel | null {
  if (!Number.isFinite(price) || price <= 0) return null;
  if (currency !== "EUR" && currency !== "USD") return null;
  // REQ-11427 REQ-11528: el texto en el idioma de la página; las cifras siguen con el formato es/en de formatMoney (como hoy).
  const L = lang6(lang);
  const t = T[L];
  const fmt = lang === "es" ? "es" : "en";
  if (!cobraElProveedor(currency, o.providerId)) {
    // REQ-11211 (PO, opción A): se cobra con Stripe en pesos → el precio final en pesos, sin «aprox.» ni línea aparte.
    const fin = finalMXN(price, currency, rates);
    return fin === null ? { amount: price, main: formatMoney(price, currency, fmt), approx: null, note: PAY_DAY[L] } : { amount: price, main: formatMoney(fin, "MXN", fmt), approx: MOSTRAR_MONEDA_PROVEEDOR ? providerCurrencyText(formatMoney(price, currency, fmt), L) /* REQ-11427 REQ-11528: «Entspricht», «Équivaut à»… */ : null, note: "" }; // PO 16 dic: + moneda del proveedor
  }
  // REQ-11571 (reemplaza la excepción de REQ-11458): FREETOUR también va con «solo Desde»: pesos arriba (sin el 3 %, cobra
  // FREETOUR en EUR) y el euro abajo; el D4 (§6 y §7: cobro en EUR, comisiones del banco) lo cubre la nota de ficha y checkout.
  const mxn = toMXN(price, currency, rates);
  const note = currency === "EUR" ? t.note(mxn !== null) : (mxn !== null ? t.approxOnly : "");
  if (mxn === null) return { amount: price, main: formatMoney(price, currency, fmt), approx: null, note };
  return { amount: price, main: formatMoney(mxn, "MXN", fmt), approx: providerCurrencyText(formatMoney(price, currency, fmt), L), note };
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
export function priceLabelsFor(items: readonly { id: string; price: number | string | null | undefined; currency: string | null | undefined; providerId?: string | null; grupoMin?: number }[], rates: FxRates | null, lang: string): CardPriceLabels {
  const out: CardPriceLabels = {};
  for (const it of items) {
    const label = tourPriceLabel(Number(it.price ?? 0), String(it.currency ?? ""), rates, lang, { providerId: it.providerId }); // REQ-11211
    if (label) out[it.id] = { main: label.main, approx: label.approx, ...(textoGrupo(it.grupoMin, lang) ? { grupo: textoGrupo(it.grupoMin, lang) } : {}) }; // REQ-11904
  }
  return out;
}
