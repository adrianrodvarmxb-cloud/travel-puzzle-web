/**
 * REQ-11163 (ola 10, PR 4 de 4) · «Tu viaje por día» en /arma-tu-viaje: de la respuesta del carrito en servidor
 * (`getCarrito`) a lo que se pinta. Puro y determinista: sin `Intl` ni reloj (INC-001). Nunca muestra el proveedor
 * (id interno), netos ni márgenes: solo el título, las personas y el precio que ya calculó el servidor.
 */
import { paisesConVisa, visaPorPaises } from "@/ficha/lib/visa-pais"; // REQ-11650
import { z } from "zod";
import { cartCopy, longDayIn, peopleIn, type CartLang } from "./copy";
import { finalMXN, toMXN, MOSTRAR_MONEDA_PROVEEDOR, providerCurrencyText, type FxRates } from "@/trips/lib/money";
import { cobraElProveedor } from "@/tours/lib/price-label";
import { operatedByLabel } from "@/ficha/lib/operator";
import { fichaDeLinea } from "./server-store";
import { eventoDeLinea, hrefEvento } from "./evento";
import { hrefReservar } from "./reservar"; // REQ-12398

// REQ-11428: los 6 idiomas del sitio (antes es/en).
type Lang = CartLang;
/** REQ-12398: el operador manda opciones TODO EN MAYÚSCULAS («WALKING CITY TOUR 12:00»): se leen como nombre propio. */
export function sinGritar(t: string): string {
  if (t !== t.toUpperCase() || !/\p{L}{4}/u.test(t)) return t;
  return t.toLowerCase().replace(/\p{L}+/gu, (w, i: number) => (i && /^(a|al|con|de|del|e|el|en|la|las|los|o|por|sin|y|and|of|the|with)$/.test(w) ? w : w[0].toUpperCase() + w.slice(1)));
}
export interface ItineraryItem { key: string; ref: string; date: string; title: string; people: string; price: string; quote: boolean; /** REQ-11458: «Equivale a €84 EUR» bajo los pesos finales. */ sub?: string; /** REQ-11737 */ image?: string; href?: string; /** REQ-12398: a reservarla fuera del carrito, con lo ya elegido; solo con precio. */ reservar?: string; operated?: string; /** REQ-12539: aviso de dos horarios a la misma hora. */ empalme?: string; /** REQ-12398: «Tour privado en español» o «Viaje de 8 días». */ option?: string; dias?: number; /** REQ-11738: lo cobra su operador, en euros, en un segundo pago. `mxn` = aproximado; null sin tipo de cambio. */ segundo?: { href: string; eur: number; mxn: number | null } }
export interface ItineraryDay { date: string; label: string; items: ItineraryItem[] }
export interface ItineraryView { empty: boolean; days: ItineraryDay[]; totals: string[]; quotes: number; /** REQ-11650 */ visa?: string[]; /** REQ-12398: los países de esa visa. */ visaPaises?: string; /** REQ-12398: total de lo que cobra Travel Puzzle (sin lo del operador). */ propio: string[] }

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
  optionId: z.string().optional(), // REQ-12398
  ficha: fichaDeLinea.optional().catch(undefined), // REQ-11737
  evento: eventoDeLinea.optional().catch(undefined), // REQ-11738
  continuar: z.string().startsWith("/reserva/").optional().catch(undefined), // REQ-11738: segundo pago ya empezado
});
const bodySchema = z.object({
  days: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), lines: z.array(lineSchema) })),
  totals: z.record(z.string(), z.number()).default({}),
  quotes: z.number().int().min(0).default(0),
});

const EMPTY: ItineraryView = { empty: true, days: [], totals: [], quotes: 0, propio: [] };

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
  const totals: Record<string, number> = {}, propio: Record<string, number> = {};
  const days = p.data.days.filter((d) => d.lines.length > 0).map((d) => ({
    date: d.date,
    label: dayLabel(d.date, lang),
    items: d.lines.map((l) => {
      const operated = operatedByLabel(l.ficha?.operator, lang);
      // REQ-12398: el nombre guardado trae «Título · opción + adicionales»; la opción va en su renglón.
      const corte = l.title.indexOf(" · "), dias = l.ficha?.dias;
      const option = corte > 0 ? sinGritar(l.title.slice(corte + 3)) : dias && !new RegExp(`\\b${dias}\\b`).test(l.title) /* el título ya lo dice */ ? cartCopy(lang).tripDays(dias) : undefined;
      const base: Omit<ItineraryItem, "price"> = { ...(l.ficha ? { href: l.ficha.path, ...(l.ficha.image ? { image: l.ficha.image } : {}) } : {}), ...(operated ? { operated } : {}), key: `${l.ref}|${l.date}`, ref: l.ref, date: l.date, title: corte > 0 ? l.title.slice(0, corte) : l.title, ...(option ? { option } : {}), ...(dias ? { dias } : {}), people: people(l.adults, l.children, lang), quote: l.quote };
      if (l.quote || l.amount === null || l.currency === null) return { ...base, price: quoteText };
      if (l.evento && l.amount === 0) { // REQ-12539: free tour: se reserva en su página, no suma ni cobra
        return { ...base, people: `${base.people} · ${l.evento.hora}`, price: cartCopy(lang).freeReserve, segundo: { href: hrefEvento(l.evento, l.date, l.adults, false), eur: 0, mxn: 0 } };
      }
      if (l.evento) { // REQ-11738: pesos aproximados (cobra el operador, sin el 3 %) y sus euros
        const mxn = toMXN(l.amount, "EUR", fx);
        const c = mxn === null ? l.currency : "MXN", eur = money(l.amount, l.currency);
        totals[c] = (totals[c] ?? 0) + (mxn ?? l.amount);
        return { ...base, people: `${base.people} · ${l.evento.hora}`, price: mxn === null ? eur : money(mxn, "MXN"), ...(mxn === null ? {} : { sub: providerCurrencyText(eur, lang) }), segundo: { href: l.continuar ?? hrefEvento(l.evento, l.date, l.adults), eur: l.amount, mxn } };
      }
      if (l.ficha) base.reservar = hrefReservar(l.ficha.path, l); // REQ-12398
      const mxn = pesosDeLinea(l.amount, l.currency, l.provider, fx);
      if (mxn === null) { totals[l.currency] = (totals[l.currency] ?? 0) + l.amount; propio[l.currency] = (propio[l.currency] ?? 0) + l.amount; return { ...base, price: money(l.amount, l.currency) }; }
      totals.MXN = (totals.MXN ?? 0) + mxn; propio.MXN = (propio.MXN ?? 0) + mxn;
      return { ...base, price: money(mxn, "MXN"), ...(MOSTRAR_MONEDA_PROVEEDOR ? { sub: providerCurrencyText(money(l.amount, l.currency), lang) } : {}) };
    }),
  }));
  if (days.length === 0) return EMPTY;
  // REQ-12539: dos horarios elegidos el mismo día a la misma hora se dejan, con aviso.
  p.data.days.filter((d) => d.lines.length > 0).forEach((d, n) => d.lines.forEach((l, k) => {
    if (l.evento && d.lines.some((o, j) => j !== k && o.evento?.hora === l.evento!.hora)) days[n].items[k].empalme = cartCopy(lang).overlap;
  }));
  // Sin tipo de cambio, los totales del servidor tal cual (como antes); con él, los pesos de cada línea sumados.
  const t = fx ? totals : p.data.totals;
  // REQ-11650: «Visa y requisitos» de los países del viaje (misma fuente que la ficha, REQ-11473).
  const paises = p.data.days.flatMap((d) => d.lines.map((l) => l.country)), visa = visaPorPaises(paises, lang);
  const textos = (x: Record<string, number>) => Object.keys(x).filter((c) => x[c] > 0).sort().map((c) => money(x[c], c));
  return { empty: false, days, totals: textos(t), propio: textos(propio), quotes: p.data.quotes, ...(visa.length ? { visa, visaPaises: paisesConVisa(paises, lang) } : {}) };
}
