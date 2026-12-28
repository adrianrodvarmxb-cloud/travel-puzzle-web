/**
 * REQ-10959 · Ola 8, paso de reserva único, PR 3: los pasos «fecha y horario» y «personas» de un tour de Tangol
 * (frente #535; plan `docs/plan-reservas-tangol-2026-11.md` §2 pasos 1–3; G1 = B firmada; REQ-10775: la reserva va
 * por la API de Tangol y el cobro con nuestro Stripe; ruta crítica 3 de REQ-10955). Puro: recibe las tarifas públicas
 * como las deja `parseTourRates` (REQ-1543: sin neto, comisión ni `Utilidad`), el día de hoy y el reloj por parámetro.
 *
 * Qué decide:
 * - qué días se ofrecen (tarifa vigente, día de operación de alguna opción, bloqueos y anticipación `HoursBooking`:
 *   la misma regla de `isDateBookable`, REQ-10513) y el precio «desde» de cada día con las opciones que SÍ salen ese día;
 * - qué opciones y horarios salen el día elegido, con su tarifa pública de adulto;
 * - el total por personas: tarifa pública × personas, con el rango de grupo (`PaxFrom`–`PaxTo`, adultos + niños) que
 *   cubre al grupo; sin tarifa de niño o de bebé para la opción, sin rango que cubra al grupo o sin adultos, no hay
 *   total y se dice por qué: nunca se inventa un precio (REQ-076, G10 = A: el precio se pide en vivo, no de la base).
 * Lo que no hace: no llama a Tangol ni a Stripe, no reserva (`MakeBooking` es del siguiente PR) y no cobra.
 */
import { cupoDelGrupo } from "@/tangol/lib/por-grupo";
import type { TangolRates } from "@/tangol/lib/schemas";
import { normalizeCurrency } from "@/tangol/lib/currency";
import type { FxRates } from "@/trips/lib/money";
import { isDateBookable, rangeRatesFromTangol, summarizeRates, type OptionSummary, type RatesSummary } from "@/tangol/lib/rates";
import { availabilityFromRanges, buildCalendar, minAdvanceDays, type ProviderCalendar } from "@/tours/lib/provider-availability";
import type { CalendarViewModel } from "@/tours/lib/calendar-view";
import type { FichaLang } from "@/ficha/lib/model";
import { menoresPermitidos, type EdadPermitida } from "@/ficha/lib/edad-permitida"; // REQ-11775
import { strictestHours } from "@/ficha/lib/cancellation"; // REQ-11725
import type { Query } from "@/ficha/lib/prefill";
import { bookingPagePath } from "./flow-page";
import type { FlowStep } from "./flow";
import { calendarViewInPesos, tangolPriceText, tangolQuoteView, type TangolQuoteView } from "./tangol-money";

export interface TangolPeople { adults: number; children: number; infants: number }

export interface TangolOptionChoice {
  code: string;
  /** Descripción de la opción; sin ella, el código. */
  name: string;
  startTime: string | null;
  /** Tarifa pública de adulto más baja vigente ese día; null si Tangol no la manda. */
  adult: number | null;
  /** Moneda ya normalizada (REQ-11323: «1» → USD); null si Tangol manda un código desconocido. */
  currency: string | null;
  /** REQ-11324: el precio de adulto como se pinta: pesos finales («MXN $1,715») o, sin tipo de cambio, la moneda del proveedor. */
  priceText: string | null;
  hoursCancelation: number | null;
  /** Enlace al paso de personas con esta opción. */
  href: string;
}

export type QuoteLineKind = "adult" | "child" | "infant" | "group";
export interface QuoteLine { kind: QuoteLineKind; count: number; unit: number; subtotal: number }
export type QuoteReason = "not-offered" | "no-adults" | "no-range" | "no-children" | "no-infants";

export interface TangolQuote {
  ok: boolean;
  lines: QuoteLine[];
  total: number | null;
  currency: string | null;
  reason: QuoteReason | null;
}

export interface TangolStepsModel {
  /** Calendario para elegir fecha (vista ya en el idioma); null si no hay un solo día que se ofrezca. */
  calendar: CalendarViewModel | null;
  /** Base del enlace de cada día: `<base>&fecha=` + AAAA-MM-DD. */
  dateHrefBase: string;
  date: string | null;
  options: TangolOptionChoice[];
  option: TangolOptionChoice | null;
  /** REQ-11835: política escrita del tour sin cancelación sin cargo; null si hay plazo. */
  cancelText: string | null;
  /** REQ-12334: cupo cuando la tarifa es por grupo (no «por adulto»); si no, null. */
  group: number | null;
  people: TangolPeople;
  ages: { childFrom: number; childTo: number; infantFrom?: number; infantTo?: number } | null; // REQ-10646
  allowedAge: EdadPermitida | null; // REQ-11775
  childrenOffered: boolean;
  infantsOffered: boolean;
  quote: TangolQuote | null;
  /** REQ-11324: la cotización en pesos finales (misma fórmula que Stripe); null sin cotización válida. */
  quoteView: TangolQuoteView | null;
  /** Enlace al paso «tus datos» cuando la cotización es válida; si no, null (no se avanza sin total). */
  nextHref: string | null;
  /** REQ-11775: mismo paso sin menores, cuando la opción no los admite y el enlace los traía; si no, null. */
  adultsOnlyHref: string | null;
  /** Enlace para volver a elegir fecha. */
  dateStepHref: string;
  /**
   * REQ-11334: la fecha elegida tiene UN solo horario y la URL aún no trae opción: enlace directo al paso «personas» con
   * ese horario ya elegido (la página redirige; como los referentes, sin botón «Elegir»). null cuando no aplica.
   */
  autoAdvanceHref: string | null;
}

/** REQ-11333: por omisión 1 adulto (como los referentes); antes 2/0/0 y, con prellenado vacío, «undefined» en la URL. */
const PEOPLE_DEFAULT: TangolPeople = { adults: 1, children: 0, infants: 0 };
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const uno = (q: Query, k: string): string | undefined => (Array.isArray(q[k]) ? q[k]![0] : q[k]);
const entero = (v: string | undefined, min: number, max: number): number | undefined => {
  if (v === undefined || !/^\d{1,2}$/.test(v)) return undefined;
  const n = Number(v);
  return n >= min && n <= max ? n : undefined;
};
const cubre = (r: { validFrom: string | null; validTo: string | null }, date: string) => (!r.validFrom || date >= r.validFrom) && (!r.validTo || date <= r.validTo);
/** Rango de grupo: `PaxFrom`/`PaxTo` en null o 0 no limitan (Tangol manda 0 cuando la tarifa no distingue tamaño de grupo). */
const enRango = (r: { paxFrom: number | null; paxTo: number | null }, pax: number) => (!r.paxFrom || r.paxFrom <= 0 || pax >= r.paxFrom) && (!r.paxTo || r.paxTo <= 0 || pax <= r.paxTo);

/**
 * Moneda de una tarifa en la ruta en vivo: la de la tarifa o, si no trae, la del tour, ambas normalizadas con el mismo
 * mapa del sync (`normalizeCurrency`, REQ-10543: Tangol manda «1» por USD en 23 tours). Un código desconocido queda en
 * null y el cobro lo rechaza (`payCurrency`); ARS/BRL pasan tal cual y también los rechaza el cobro, con razón.
 */
// REQ-11323
export function rateCurrency(rate: { currency: string | null } | null | undefined, tour: Pick<TangolRates, "currency">): string | null {
  return normalizeCurrency(rate?.currency) ?? normalizeCurrency(tour.currency);
}

/** Cadena de consulta de la página de reserva en orden fijo (paso, fecha, opcion, adultos, ninos, bebes). */
// REQ-10959
export function tangolQuery(s: { paso: FlowStep; date: string | null; option: string | null; people: TangolPeople | null }): string {
  const qs = new URLSearchParams();
  qs.set("paso", s.paso);
  if (s.date) qs.set("fecha", s.date);
  if (s.option) qs.set("opcion", s.option);
  if (s.people) {
    qs.set("adultos", String(s.people.adults));
    qs.set("ninos", String(s.people.children));
    qs.set("bebes", String(s.people.infants));
  }
  return qs.toString();
}

/** Las opciones que salen un día: tarifa vigente, día de operación y anticipación de ESA opción. */
// REQ-10959
function opcionesDelDia(s: RatesSummary, date: string, now: Date): OptionSummary[] {
  return s.options.filter((o) => isDateBookable({ rates: s.rates, blackouts: s.blackouts, options: [o] }, date, { now }));
}

/** REQ-12350: con `pax`, la tarifa de ese tamaño de grupo (la que se va a cobrar); si ninguna lo cubre, la más baja del día. */
const adultoDesde = (s: RatesSummary, option: string, date: string, pax?: number): number | null => {
  const delDia = s.rates.filter((r) => r.option === option && cubre(r, date));
  const propias = pax ? delDia.filter((r) => enRango(r, pax)) : [];
  const adultos = (propias.length ? propias : delDia).map((r) => r.rackAdult);
  return adultos.length ? Math.min(...adultos) : null;
};

/** Opciones y horarios del día elegido con su tarifa pública de adulto; vacío si el día no se ofrece. */
// REQ-10959
export function tangolDateOptions(rates: TangolRates, date: string, opts: { now: Date; pax?: number; hrefFor?: (code: string) => string }): TangolOptionChoice[] {
  const s = summarizeRates(rates);
  return opcionesDelDia(s, date, opts.now).map((o) => ({
    code: o.code,
    name: o.description?.trim() || o.code,
    startTime: o.startTime,
    adult: adultoDesde(s, o.code, date, opts.pax),
    currency: rateCurrency(s.rates.find((r) => r.option === o.code && cubre(r, date)), rates), // REQ-11323
    priceText: null, // REQ-11324: lo llena `tangolSteps`, que conoce el tipo de cambio y el idioma
    hoursCancelation: o.hoursCancelation,
    href: opts.hrefFor ? opts.hrefFor(o.code) : "",
  }));
}

/**
 * Calendario de los próximos meses: parte del calendario común por rangos (REQ-3468) y deja ofrecido solo lo que
 * `isDateBookable` acepta con las opciones (REQ-10513); el «desde» del día es el de las opciones que salen ese día.
 */
// REQ-10959
export function tangolCalendar(rates: TangolRates, opts: { today: string; now: Date; months: number; pax?: number }): ProviderCalendar | null {
  const s = summarizeRates(rates);
  const rango = rangeRatesFromTangol(rates);
  const base = buildCalendar(availabilityFromRanges(rango), { today: opts.today, months: opts.months, minDays: minAdvanceDays(rango.hoursBooking), currency: rango.currency });
  if (!base) return null;
  const months = base.months.map((m) => ({
    month: m.month,
    days: m.days.map((d) => {
      if (!d.bookable) return d;
      const ops = opcionesDelDia(s, d.date, opts.now);
      if (!ops.length) return { ...d, bookable: false, from: null };
      const precios = ops.map((o) => adultoDesde(s, o.code, d.date, opts.pax)).filter((p): p is number => p !== null);
      return { ...d, from: precios.length ? Math.min(...precios) : null };
    }),
  }));
  const start = months.findIndex((m) => m.days.some((d) => d.bookable));
  if (start < 0) return null;
  return { months, currency: normalizeCurrency(base.currency), start }; // REQ-11323
}

/** Total por personas (REQ-11775: `menores` dice si la edad permitida deja ir a niños y bebés) con la tarifa pública del rango de grupo que cubre a adultos + niños. */
// REQ-10959
export function tangolPeopleQuote(rates: TangolRates, i: { date: string; option: string; adults: number; children: number; infants: number; menores?: { ninos: boolean; bebes: boolean } }): TangolQuote {
  const s = summarizeRates(rates);
  const sin = (reason: QuoteReason): TangolQuote => ({ ok: false, lines: [], total: null, currency: rateCurrency(null, rates), reason }); // REQ-11323
  if (!opcionesDelDia(s, i.date, new Date(0)).some((o) => o.code === i.option)) return sin("not-offered");
  if (i.adults < 1) return sin("no-adults");
  const pax = i.adults + i.children;
  const cupo = cupoDelGrupo(rates.tourId); // REQ-12334
  if (cupo !== null && pax > cupo) return sin("no-range");
  const candidatas = s.rates.filter((r) => r.option === i.option && cubre(r, i.date) && enRango(r, pax));
  if (!candidatas.length) return sin("no-range");
  const r = candidatas.reduce((a, b) => (b.rackAdult < a.rackAdult ? b : a));
  if (i.children > 0 && i.menores?.ninos === false) return sin("no-children");
  if (i.infants > 0 && i.menores?.bebes === false) return sin("no-infants");
  // REQ-12334: la tarifa de grupo se cobra una sola vez, vayan los que vayan dentro del cupo.
  if (cupo !== null) {
    return { ok: true, lines: [{ kind: "group", count: 1, unit: r.rackAdult, subtotal: r.rackAdult }], total: r.rackAdult, currency: rateCurrency(r, rates), reason: null };
  }
  if (i.children > 0 && r.rackChild === null) return sin("no-children");
  if (i.infants > 0 && r.rackInfant === null) return sin("no-infants");
  const lines: QuoteLine[] = [{ kind: "adult", count: i.adults, unit: r.rackAdult, subtotal: i.adults * r.rackAdult }];
  if (i.children > 0) lines.push({ kind: "child", count: i.children, unit: r.rackChild!, subtotal: i.children * r.rackChild! });
  if (i.infants > 0) lines.push({ kind: "infant", count: i.infants, unit: r.rackInfant!, subtotal: i.infants * r.rackInfant! });
  const total = Math.round(lines.reduce((t, l) => t + l.subtotal, 0) * 100) / 100;
  return { ok: true, lines, total, currency: rateCurrency(r, rates), reason: null }; // REQ-11323
}

const NOTA_ELIGE: Record<FichaLang, string> = {
  es: "Elige una fecha. Precio por adulto de cada fecha; el total sale con las personas.",
  en: "Choose a date. Price per adult for each date; the total comes with the people.",
  pt: "Escolha uma data. Preço por adulto em cada data; o total sai com as pessoas.",
  fr: "Choisissez une date. Prix par adulte pour chaque date ; le total s'affiche avec les personnes.",
  de: "Wählen Sie ein Datum. Preis pro Erwachsenen je Datum; die Summe ergibt sich mit den Personen.",
  it: "Scegli una data. Prezzo per adulto per ogni data; il totale esce con le persone.",
};

/** REQ-12350: ¿la tarifa por adulto cambia según cuántos viajen? */
const cambiaPorPersonas = (r: TangolRates): boolean => {
  const vistas = new Map<string, number>();
  return r.rates.some((x) => {
    const k = `${x.option}|${x.validFrom}|${x.validTo}`, antes = vistas.get(k);
    vistas.set(k, x.rackAdult);
    return antes !== undefined && antes !== x.rackAdult;
  });
};

const NOTA_PERSONAS: Record<FichaLang, (n: number) => string> = {
  es: (n) => `Elige una fecha. Precio por adulto si ${n === 1 ? "viaja 1 persona" : `viajan ${n} personas`}; cambia según cuántas vayan.`,
  en: (n) => `Choose a date. Price per adult for ${n === 1 ? "1 traveler" : `${n} travelers`}; it changes with the group size.`,
  pt: (n) => `Escolha uma data. Preço por adulto para ${n === 1 ? "1 pessoa" : `${n} pessoas`}; muda conforme o número de pessoas.`,
  fr: (n) => `Choisissez une date. Prix par adulte pour ${n === 1 ? "1 personne" : `${n} personnes`} ; il change selon le nombre de personnes.`,
  de: (n) => `Wählen Sie ein Datum. Preis pro Erwachsenen für ${n === 1 ? "1 Person" : `${n} Personen`}; er ändert sich je nach Personenzahl.`,
  it: (n) => `Scegli una data. Prezzo per adulto per ${n === 1 ? "1 persona" : `${n} persone`}; cambia in base al numero di persone.`,
};

// REQ-12334
const NOTA_GRUPO: Record<FichaLang, (n: number) => string> = {
  es: (n) => `Elige una fecha. Cada precio es por todo el grupo, de 1 a ${n} personas.`,
  en: (n) => `Choose a date. Each price covers the whole group, 1 to ${n} people.`,
  pt: (n) => `Escolha uma data. Cada preço é pelo grupo inteiro, de 1 a ${n} pessoas.`,
  fr: (n) => `Choisissez une date. Chaque prix couvre tout le groupe, de 1 à ${n} personnes.`,
  de: (n) => `Wählen Sie ein Datum. Jeder Preis gilt für die ganze Gruppe, 1 bis ${n} Personen.`,
  it: (n) => `Scegli una data. Ogni prezzo vale per tutto il gruppo, da 1 a ${n} persone.`,
};

/** Personas de la URL (adultos 1–20, niños y bebés 0–20); lo inválido vuelve al valor por omisión. */
// REQ-10959
export function tangolPeopleFromQuery(q: Query, fallback: Partial<TangolPeople> = {}): TangolPeople {
  // REQ-11333: un prellenado sin valor (undefined) no pisa el valor por omisión; antes salía `adultos=undefined` en la URL.
  const d = { ...PEOPLE_DEFAULT, ...Object.fromEntries(Object.entries(fallback).filter(([, v]) => typeof v === "number" && Number.isInteger(v) && v >= 0)) } as TangolPeople;
  return {
    adults: entero(uno(q, "adultos"), 1, 20) ?? d.adults,
    children: entero(uno(q, "ninos"), 0, 20) ?? d.children,
    infants: entero(uno(q, "bebes"), 0, 20) ?? d.infants,
  };
}

/** El modelo de los dos pasos a partir de la URL; lo que no se ofrece se descarta en silencio. */
// REQ-10959
export function tangolSteps(i: {
  rates: TangolRates;
  today: string;
  now: Date;
  months: number;
  lang: FichaLang;
  slug: string;
  query: Query;
  ages: { childFrom: number; childTo: number; infantFrom?: number; infantTo?: number } | null; // REQ-10646
  allowedAge?: EdadPermitida | null; // REQ-11775
  /** Personas que ya traía la ficha (prellenado de Mila, REQ-10820); si no, 2/0/0. */
  prefill?: Partial<TangolPeople>;
  /** REQ-11324: FIX de Banxico para mostrar pesos finales; null = sin tipo de cambio, se queda la moneda del proveedor. */
  fx: FxRates | null;
  /** REQ-11725: plazo de cancelación de la ficha (horas); la opción nunca promete menos anticipación que ella (REQ-10654). */
  cancelHours?: number | null;
  /** REQ-11835: la política escrita cuando el tour no tiene cancelación sin cargo («no reembolsable»): se dice antes de pagar. */
  cancelText?: string | null;
}): TangolStepsModel {
  const base = bookingPagePath(i.slug);
  const people = tangolPeopleFromQuery(i.query, i.prefill);
  const pax = people.adults + people.children; // REQ-12350
  const cal = tangolCalendar(i.rates, { today: i.today, now: i.now, months: i.months, pax });
  const calendar = cal ? calendarViewInPesos(cal, i.fx, i.lang) : null; // REQ-11324
  const cupo = cupoDelGrupo(i.rates.tourId); // REQ-12334
  if (calendar) calendar.copy = { ...calendar.copy, note: cupo === null ? (cambiaPorPersonas(i.rates) ? (NOTA_PERSONAS[i.lang] ?? NOTA_PERSONAS.es)(pax) : NOTA_ELIGE[i.lang] ?? NOTA_ELIGE.es) : (NOTA_GRUPO[i.lang] ?? NOTA_GRUPO.es)(cupo) };

  const pedida = uno(i.query, "fecha");
  const fecha = pedida && FECHA.test(pedida) ? pedida : null;
  const options = fecha
    ? tangolDateOptions(i.rates, fecha, { now: i.now, pax, hrefFor: (code) => `${base}?${tangolQuery({ paso: "people", date: fecha, option: code, people })}` }).map((o) => ({ ...o, priceText: tangolPriceText(o.adult, o.currency, i.fx, i.lang), hoursCancelation: strictestHours(o.hoursCancelation, i.cancelHours) })) // REQ-11324, REQ-11725
    : [];
  const date = options.length ? fecha : null;
  const codigo = uno(i.query, "opcion");
  const option = date && codigo ? options.find((o) => o.code === codigo) ?? null : null;

  const s = summarizeRates(i.rates);
  const tarifas = option && date ? s.rates.filter((r) => r.option === option.code && cubre(r, date)) : [];
  const menores = menoresPermitidos(i.ages, i.allowedAge); // REQ-11775
  const childrenOffered = menores.ninos && tarifas.some((r) => r.rackChild !== null);
  const infantsOffered = menores.bebes && tarifas.some((r) => r.rackInfant !== null);
  const quote = option && date ? tangolPeopleQuote(i.rates, { date, option: option.code, ...people, menores }) : null;
  const quoteView = quote?.ok && quote.total !== null ? tangolQuoteView({ lines: quote.lines, total: quote.total, currency: quote.currency }, i.fx, i.lang) : null; // REQ-11324

  return {
    calendar,
    dateHrefBase: `${base}?${tangolQuery({ paso: "date-time", date: null, option: null, people })}&fecha=`,
    date,
    options,
    option,
    cancelText: i.cancelText ?? null,
    group: cupoDelGrupo(i.rates.tourId), // REQ-12334
    people,
    ages: i.ages,
    allowedAge: i.allowedAge ?? null,
    childrenOffered,
    infantsOffered,
    quote,
    quoteView,
    nextHref: quote?.ok && option && date ? `${base}?${tangolQuery({ paso: "details", date, option: option.code, people })}` : null,
    adultsOnlyHref: option && date && (quote?.reason === "no-children" || quote?.reason === "no-infants") ? `${base}?${tangolQuery({ paso: "people", date, option: option.code, people: { ...people, children: 0, infants: 0 } })}` : null,
    dateStepHref: `${base}?${tangolQuery({ paso: "date-time", date, option: null, people })}`,
    autoAdvanceHref: date && !codigo && options.length === 1 ? options[0].href : null, // REQ-11334
  };
}
