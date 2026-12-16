/**
 * REQ-11163 (ola 10, PR 4 de 4) · «Tu viaje por día» en /arma-tu-viaje: de la respuesta del carrito en servidor
 * (`getCarrito`) a lo que se pinta. Puro y determinista: sin `Intl` ni reloj (INC-001). Nunca muestra el proveedor
 * (id interno), netos ni márgenes: solo el título, las personas y el precio que ya calculó el servidor.
 */
import { z } from "zod";
import { cartCopy, longDayIn, peopleIn, type CartLang } from "./copy";

// REQ-11428: los 6 idiomas del sitio (antes es/en).
type Lang = CartLang;
export interface ItineraryItem { key: string; ref: string; date: string; title: string; people: string; price: string; quote: boolean }
export interface ItineraryDay { date: string; label: string; items: ItineraryItem[] }
export interface ItineraryView { empty: boolean; days: ItineraryDay[]; totals: string[]; quotes: number }

const SYMBOL: Record<string, string> = { MXN: "$", USD: "$", EUR: "€" };

/** «sábado 16 de enero de 2027» / «Saturday, January 16, 2027» (y pt/fr/it/de, REQ-11428). */
// REQ-11163 REQ-11428
export function dayLabel(iso: string, lang: Lang): string {
  return longDayIn(iso, lang);
}

function money(amount: number, currency: string): string {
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
});
const bodySchema = z.object({
  days: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), lines: z.array(lineSchema) })),
  totals: z.record(z.string(), z.number()).default({}),
  quotes: z.number().int().min(0).default(0),
});

const EMPTY: ItineraryView = { empty: true, days: [], totals: [], quotes: 0 };

// REQ-11163
export function itineraryView(raw: unknown, lang: Lang): ItineraryView {
  const p = bodySchema.safeParse(raw);
  if (!p.success) return EMPTY; // respuesta rara: la sección no sale y la página sigue (regla 8)
  const quoteText = cartCopy(lang).toQuote; // REQ-11428
  const days = p.data.days.filter((d) => d.lines.length > 0).map((d) => ({
    date: d.date,
    label: dayLabel(d.date, lang),
    items: d.lines.map((l) => ({
      key: `${l.ref}|${l.date}`, ref: l.ref, date: l.date, title: l.title, people: people(l.adults, l.children, lang), quote: l.quote,
      price: l.quote || l.amount === null || l.currency === null ? quoteText : money(l.amount, l.currency),
    })),
  }));
  if (days.length === 0) return EMPTY;
  const totals = Object.keys(p.data.totals).sort().map((c) => money(p.data.totals[c], c));
  return { empty: false, days, totals, quotes: p.data.quotes };
}
