/**
 * REQ-11163 (ola 10, PR 4 de 4) · «Tu viaje por día» en /arma-tu-viaje: de la respuesta del carrito en servidor
 * (`getCarrito`) a lo que se pinta. Puro y determinista: sin `Intl` ni reloj (INC-001). Nunca muestra el proveedor
 * (id interno), netos ni márgenes: solo el título, las personas y el precio que ya calculó el servidor.
 */
import { visaPorPaises } from "@/ficha/lib/visa-pais"; // REQ-11650
import { z } from "zod";
import { cartCopy, longDayIn, peopleIn, type CartLang } from "./copy";
import { finalMXN, MOSTRAR_MONEDA_PROVEEDOR, providerCurrencyText, type FxRates } from "@/trips/lib/money";
import { cobraElProveedor } from "@/tours/lib/price-label";
import { operatedByLabel } from "@/ficha/lib/operator";
import { fichaDeLinea } from "./server-store";

// REQ-11428: los 6 idiomas del sitio (antes es/en).
type Lang = CartLang;
export interface ItineraryItem { key: string; ref: string; date: string; title: string; people: string; price: string; quote: boolean; /** REQ-11458: «Equivale a €84 EUR» bajo los pesos finales. */ sub?: string; /** REQ-11737 */ image?: string; href?: string; operated?: string }
export interface ItineraryDay { date: string; label: string; items: ItineraryItem[] }
export interface ItineraryView { empty: boolean; days: ItineraryDay[]; totals: string[]; quotes: number; /** REQ-11650 */ visa?: string[] }

const SYMBOL: Record<string, string> = { MXN: "$", USD: "$", EUR: "€" };

/** «sábado 16 de enero de 2027» / «Saturday, January 16, 2027» (y pt/fr/it/de, REQ-11428). */
// REQ-11163 REQ-11428
export function dayLabel(iso: string, lang: Lang): string {
  return longDayIn(iso, lang);
}

export function money(amount: number, currency: string): string {
  const [int, dec] = (Math.round(amount * 100) / 100).toFixed(2).split(".");
  const n = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (dec === "00" ? "" : `.${dec}`);
  return SYMBOL[currency] ? `${currency} ${SYMBOL[currency]}${n}` : `${currency} ${n}`;
}

function people(adults: number, children: number, lang: Lang): string {
  return peopleIn(adults, children, lang); // REQ-11428
}

const lineSchema = z.object({
  ref: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), title: z.string(), adults: z.number().int().min(1), children: z.number().int().min(0),
  quote: z.boolean(), amount: z.number().nullable(), currency: z.string().nullable(),
  provider: z.string().optional(), // REQ-11458: solo para saber quién cobra; nunca se pinta
  country: z.string().optional(), // REQ-11650
  ficha: fichaDeLinea.optional().catch(undefined), // REQ-11737
});
const bodySchema = z.object({
  days: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), lines: z.array(lineSchema) })),
  totals: z.record(z.string(), z.number()).default({}),
  quotes: z.number().int().min(0).default(0),
});

const EMPTY: ItineraryView = { empty: true, days: [], totals: [], quotes: 0 };

/** Pesos finales que cobra Stripe por la línea (agencias y Tangol); null si la cobra el proveedor (FREETOUR) o no hay tipo de cambio. */
// REQ-11458
function pesosDeLinea(amount: number, currency: string, provider: string | undefined, fx: FxRates | null): number | null {
  if (!fx || (currency !== "EUR" && currency !== "USD") || cobraElProveedor(currency, provider ?? "agencia")) return null;
  return finalMXN(amount, currency, fx);
}

// REQ-11163, REQ-11458 (PO 16 dic 2026: pesos finales con las reglas definidas y la moneda del proveedor tal cual)
export function itineraryView(raw: unknown, lang: Lang, fx: FxRates | null = null): ItineraryView {
  const p = bodySchema.safeParse(raw);
  if (!p.success) return EMPTY; // respuesta rara: la sección no sale y la página sigue (regla 8)
  const quoteText = cartCopy(lang).toQuote; // REQ-11428
  const totals: Record<string, number> = {};
  const days = p.data.days.filter((d) => d.lines.length > 0).map((d) => ({
    date: d.date,
    label: dayLabel(d.date, lang),
    items: d.lines.map((l) => {
      const operated = operatedByLabel(l.ficha?.operator, lang);
      const base = { ...(l.ficha ? { href: l.ficha.path, ...(l.ficha.image ? { image: l.ficha.image } : {}) } : {}), ...(operated ? { operated } : {}), key: `${l.ref}|${l.date}`, ref: l.ref, date: l.date, title: l.title, people: people(l.adults, l.children, lang), quote: l.quote };
      if (l.quote || l.amount === null || l.currency === null) return { ...base, price: quoteText };
      const mxn = pesosDeLinea(l.amount, l.currency, l.provider, fx);
      if (mxn === null) { totals[l.currency] = (totals[l.currency] ?? 0) + l.amount; return { ...base, price: money(l.amount, l.currency) }; }
      totals.MXN = (totals.MXN ?? 0) + mxn;
      return { ...base, price: money(mxn, "MXN"), ...(MOSTRAR_MONEDA_PROVEEDOR ? { sub: providerCurrencyText(money(l.amount, l.currency), lang) } : {}) };
    }),
  }));
  if (days.length === 0) return EMPTY;
  // Sin tipo de cambio, los totales del servidor tal cual (como antes); con él, los pesos de cada línea sumados.
  const t = fx ? totals : p.data.totals;
  // REQ-11650: «Visa y requisitos» de los países del viaje (misma fuente que la ficha, REQ-11473).
  const visa = visaPorPaises(p.data.days.flatMap((d) => d.lines.map((l) => l.country)), lang);
  return { empty: false, days, totals: Object.keys(t).sort().map((c) => money(t[c], c)), quotes: p.data.quotes, ...(visa.length ? { visa } : {}) };
}
