/**
 * REQ-11163 (ola 10, PR 4 de 4) · «Tu viaje por día» en /arma-tu-viaje: de la respuesta del carrito en servidor
 * (`getCarrito`) a lo que se pinta. Puro y determinista: sin `Intl` ni reloj (INC-001). Nunca muestra el proveedor
 * (id interno), netos ni márgenes: solo el título, las personas y el precio que ya calculó el servidor.
 */
import { z } from "zod";

type Lang = "es" | "en";
export interface ItineraryItem { key: string; ref: string; date: string; title: string; people: string; price: string; quote: boolean }
export interface ItineraryDay { date: string; label: string; items: ItineraryItem[] }
export interface ItineraryView { empty: boolean; days: ItineraryDay[]; totals: string[]; quotes: number }

const DAYS = { es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"], en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] };
const MONTHS = {
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
const SYMBOL: Record<string, string> = { MXN: "$", USD: "$", EUR: "€" };

/** «sábado 16 de enero de 2027» / «Saturday, January 16, 2027». */
// REQ-11163
export function dayLabel(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return lang === "en" ? `${DAYS.en[wd]}, ${MONTHS.en[m - 1]} ${d}, ${y}` : `${DAYS.es[wd]} ${d} de ${MONTHS.es[m - 1]} de ${y}`;
}

function money(amount: number, currency: string): string {
  const [int, dec] = (Math.round(amount * 100) / 100).toFixed(2).split(".");
  const n = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (dec === "00" ? "" : `.${dec}`);
  return SYMBOL[currency] ? `${currency} ${SYMBOL[currency]}${n}` : `${currency} ${n}`;
}

function people(adults: number, children: number, lang: Lang): string {
  const a = lang === "en" ? `${adults} adult${adults === 1 ? "" : "s"}` : `${adults} adulto${adults === 1 ? "" : "s"}`;
  if (!children) return a;
  const c = lang === "en" ? `${children} ${children === 1 ? "child" : "children"}` : `${children} menor${children === 1 ? "" : "es"}`;
  return `${a} · ${c}`;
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
  const quoteText = lang === "en" ? "To be quoted" : "Por cotizar";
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
