/**
 * Vista del calendario de fechas: todo lo que depende del idioma se arma AQUÍ, en el servidor (INC-001).
 * El componente de cliente solo cambia de mes; no formatea nada ni mira el reloj.
 *
 * Puro. Lo que sale de aquí es lo único que viaja al cliente: día, si se ofrece y su precio público.
 * Ni neto, ni comisión, ni nombre del proveedor (REQ-1543, REQ-1556, REQ-3471).
 */
import type { DayAvailability } from "./date-availability";
import type { ProviderCalendar } from "./provider-availability";

export interface CellView {
  day: number;
  date: string;
  bookable: boolean;
  /** Precio público ya formateado (sin Intl), o null si ese día no se ofrece o es gratis. */
  price: string | null;
  /** REQ-11458: precio del día en la moneda del proveedor, chico bajo los pesos finales («€84», «US$53»). */
  sub?: string;
  /** Se ofrece sin precio publicado: «por confirmar» (REQ-10863, plan REQ-3454 G3). Ausente en los demás días. */
  quote?: true;
  /** REQ-11228: día con recargo o adicional especial (puntito y leyenda). Ausente en los demás días. */
  special?: true;
  /** REQ-10914: motivo por el que no se ofrece, ya en el idioma. */
  why?: string;
}

export interface MonthView {
  month: string;
  label: string;
  /** Rejilla de 7 columnas desde el lunes; `null` son los huecos antes del día 1 y después del último. */
  cells: (CellView | null)[];
  /** REQ-10914: motivos de los días tachados del mes. */
  why?: string;
  /** REQ-10914: qué significa «por confirmar», si el mes lo tiene. */
  quote?: string;
}

export interface CalendarCopy {
  months: string[];
  weekdays: string[];
  title: string;
  note: string;
  closed: string;
  prev: string;
  next: string;
  /** Etiqueta del día «por confirmar» (REQ-10863). */
  quote: string;
}

export interface CalendarViewModel {
  months: MonthView[];
  weekdays: string[];
  currency: string | null;
  /** REQ-10914: vigencia y aviso mínimo. */
  terms?: string;
  /** Mes que se abre: el primero con alguna fecha que se ofrece. */
  start: number;
  copy: Pick<CalendarCopy, "title" | "note" | "closed" | "prev" | "next" | "quote"> & { /** REQ-11228: leyenda del puntito. */ special?: string };
}

const MESES: Record<string, string> = {
  es: "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre",
  en: "January|February|March|April|May|June|July|August|September|October|November|December",
  pt: "janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro",
  de: "Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember",
  fr: "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre",
  it: "gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre",
};

/** Días de la semana desde el lunes (como los calendarios de Civitatis y GetYourGuide en español). */
const DIAS: Record<string, string> = {
  es: "lun|mar|mié|jue|vie|sáb|dom",
  en: "Mon|Tue|Wed|Thu|Fri|Sat|Sun",
  pt: "seg|ter|qua|qui|sex|sáb|dom",
  de: "Mo|Di|Mi|Do|Fr|Sa|So",
  fr: "lun|mar|mer|jeu|ven|sam|dim",
  it: "lun|mar|mer|gio|ven|sab|dom",
};

const TEXTOS: Record<string, Pick<CalendarCopy, "title" | "note" | "closed" | "prev" | "next" | "quote">> = {
  es: { title: "Fechas y precios", note: "Precio por adulto de cada fecha. La fecha se confirma al apartar.", closed: "Sin salida", prev: "Mes anterior", next: "Mes siguiente", quote: "Por confirmar" },
  en: { title: "Dates and prices", note: "Price per adult for each date. The date is confirmed when you book.", closed: "No departure", prev: "Previous month", next: "Next month", quote: "Price on request" },
  pt: { title: "Datas e preços", note: "Preço por adulto em cada data. A data se confirma na reserva.", closed: "Sem saída", prev: "Mês anterior", next: "Mês seguinte", quote: "A confirmar" },
  de: { title: "Termine und Preise", note: "Preis pro Erwachsenen für jedes Datum. Das Datum wird bei der Buchung bestätigt.", closed: "Keine Abfahrt", prev: "Voriger Monat", next: "Nächster Monat", quote: "Preis auf Anfrage" },
  fr: { title: "Dates et prix", note: "Prix par adulte pour chaque date. La date est confirmée à la réservation.", closed: "Pas de départ", prev: "Mois précédent", next: "Mois suivant", quote: "Prix sur demande" },
  it: { title: "Date e prezzi", note: "Prezzo per adulto per ogni data. La data si conferma alla prenotazione.", closed: "Nessuna partenza", prev: "Mese precedente", next: "Mese successivo", quote: "Prezzo su richiesta" },
};

// REQ-10914: orden de los argumentos de `rango`: desde, hasta.
const MOTIVOS: Record<string, { why: Record<NonNullable<DayAvailability["why"]>, string>; prefix: string; rango: (a: string, b: string) => string; desde: (a: string) => string; hasta: (b: string) => string; aviso: (t: string) => string; dias: string; quote: string }> = {
  es: { why: { notice: "antes del aviso mínimo", closed: "cerrado por el operador", weekday: "sin salida ese día de la semana", validity: "fuera de la vigencia de las tarifas" }, prefix: "Días tachados", rango: (a, b) => `Tarifas vigentes del ${a} al ${b}`, desde: (a) => `Tarifas vigentes desde el ${a}`, hasta: (b) => `Tarifas vigentes hasta el ${b}`, aviso: (t) => `Se pide con ${t} de anticipación`, dias: "días", quote: "Por confirmar: el operador aún no publica tarifa para esa fecha." },
  en: { why: { notice: "inside the minimum notice period", closed: "closed by the operator", weekday: "no departure on that weekday", validity: "outside the rate validity" }, prefix: "Crossed-out days", rango: (a, b) => `Rates valid from ${a} to ${b}`, desde: (a) => `Rates valid from ${a}`, hasta: (b) => `Rates valid until ${b}`, aviso: (t) => `Request at least ${t} in advance`, dias: "days", quote: "Price on request: the operator has not published a rate for that date yet." },
  pt: { why: { notice: "antes do aviso mínimo", closed: "fechado pelo operador", weekday: "sem saída nesse dia da semana", validity: "fora da vigência das tarifas" }, prefix: "Dias riscados", rango: (a, b) => `Tarifas válidas de ${a} a ${b}`, desde: (a) => `Tarifas válidas a partir de ${a}`, hasta: (b) => `Tarifas válidas até ${b}`, aviso: (t) => `Peça com ${t} de antecedência`, dias: "dias", quote: "A confirmar: o operador ainda não publicou a tarifa dessa data." },
  de: { why: { notice: "innerhalb der Mindestvorlaufzeit", closed: "vom Veranstalter geschlossen", weekday: "keine Abfahrt an diesem Wochentag", validity: "außerhalb der Preisgültigkeit" }, prefix: "Durchgestrichene Tage", rango: (a, b) => `Preise gültig vom ${a} bis ${b}`, desde: (a) => `Preise gültig ab ${a}`, hasta: (b) => `Preise gültig bis ${b}`, aviso: (t) => `Anfrage mindestens ${t} im Voraus`, dias: "Tage", quote: "Preis auf Anfrage: Der Veranstalter hat für dieses Datum noch keinen Preis veröffentlicht." },
  fr: { why: { notice: "avant le préavis minimum", closed: "fermé par l'opérateur", weekday: "pas de départ ce jour de la semaine", validity: "hors de la validité des tarifs" }, prefix: "Jours barrés", rango: (a, b) => `Tarifs valables du ${a} au ${b}`, desde: (a) => `Tarifs valables à partir du ${a}`, hasta: (b) => `Tarifs valables jusqu'au ${b}`, aviso: (t) => `À demander ${t} à l'avance`, dias: "jours", quote: "Prix sur demande : l'opérateur n'a pas encore publié de tarif pour cette date." },
  it: { why: { notice: "entro il preavviso minimo", closed: "chiuso dall'operatore", weekday: "nessuna partenza in quel giorno della settimana", validity: "fuori dalla validità delle tariffe" }, prefix: "Giorni barrati", rango: (a, b) => `Tariffe valide dal ${a} al ${b}`, desde: (a) => `Tariffe valide dal ${a}`, hasta: (b) => `Tariffe valide fino al ${b}`, aviso: (t) => `Da richiedere con ${t} di anticipo`, dias: "giorni", quote: "Prezzo su richiesta: l'operatore non ha ancora pubblicato la tariffa per questa data." },
};

/** «2027-04-01» → «1 abr 2027», sin Intl. */
const fecha = (d: string, meses: string[]) => `${Number(d.slice(8, 10))} ${meses[Number(d.slice(5, 7)) - 1]?.slice(0, 3)} ${d.slice(0, 4)}`;

// REQ-11962
const NOTA_GRUPO: Record<string, string> = {
  es: "Precio por grupo de cada fecha. La fecha se confirma al apartar.",
  en: "Price per group for each date. The date is confirmed when you book.",
  pt: "Preço por grupo em cada data. A data se confirma na reserva.",
  de: "Preis pro Gruppe für jedes Datum. Das Datum wird bei der Buchung bestätigt.",
  fr: "Prix par groupe pour chaque date. La date est confirmée à la réservation.",
  it: "Prezzo per gruppo per ogni data. La data si conferma alla prenotazione.",
};

// REQ-11963, UX-72: calendario sin ningún precio no promete «precio por adulto».
const NOTA_COTIZAR: Record<string, string> = {
  es: "Elige tu fecha. Confirmamos el precio antes de cualquier cobro.",
  en: "Pick your date. We confirm the price before any charge.",
  pt: "Escolha a data. Confirmamos o preço antes de qualquer cobrança.",
  de: "Wählen Sie Ihr Datum. Wir bestätigen den Preis vor jeder Zahlung.",
  fr: "Choisissez votre date. Nous confirmons le prix avant tout paiement.",
  it: "Scegli la data. Confermiamo il prezzo prima di ogni addebito.",
};

// REQ-3469
export function calendarCopy(lang: string): CalendarCopy {
  const l = MESES[lang] ? lang : "en";
  return { months: MESES[l].split("|"), weekdays: DIAS[l].split("|"), ...TEXTOS[l] };
}

/** «2026-12» → «diciembre 2026». Sin Intl: tabla fija, igual en el servidor y en el cliente. */
// REQ-3469
export function monthLabel(month: string, copy: CalendarCopy): string {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) return month;
  return `${copy.months[Number(m[2]) - 1] ?? month} ${m[1]}`;
}

/** Precio del día, sin Intl y sin redondeos que engañen (dos decimales como máximo). */
// REQ-3469
export function dayPrice(from: number | null, currency: string | null): string | null {
  if (from === null || !(from > 0)) return null;
  const n = Math.round(from * 100) / 100;
  return currency ? `${currency} ${n}` : String(n);
}

const LUNES = (jsDay: number) => (jsDay + 6) % 7;

/** Rejilla de 7 columnas de un mes, con los huecos de los bordes. Pura. */
// REQ-3469
export function monthGrid(days: readonly DayAvailability[]): (CellView | null)[] {
  if (!days.length) return [];
  const primero = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const antes: null[] = Array(LUNES(primero)).fill(null);
  const celdas: (CellView | null)[] = [
    ...antes,
    ...days.map((d) => ({ day: Number(d.date.slice(8, 10)), date: d.date, bookable: d.bookable, price: dayPrice(d.from, d.currency), ...(d.quote && d.bookable ? { quote: true as const } : {}), ...(d.why ? { why: d.why } : {}) })),
  ];
  while (celdas.length % 7 !== 0) celdas.push(null);
  return celdas;
}

/** Todo lo que el cliente necesita para pintar el calendario, ya en el idioma de la página. */
// REQ-3469, REQ-3471
export function calendarView(cal: ProviderCalendar, lang: string): CalendarViewModel {
  const copy = calendarCopy(lang);
  const textos = MOTIVOS[MESES[lang] ? lang : "en"];
  const { validFrom: a, validTo: b, noticeHours: h } = cal.terms ?? {};
  const vigencia = a && b ? textos.rango(fecha(a, copy.months), fecha(b, copy.months)) : a ? textos.desde(fecha(a, copy.months)) : b ? textos.hasta(fecha(b, copy.months)) : null;
  const terms = [vigencia, h ? textos.aviso(h >= 48 && h % 24 === 0 ? `${h / 24} ${textos.dias}` : `${h} h`) : null].filter(Boolean).join(" · ");

  const abiertos = cal.months.flatMap((m) => m.days).filter((d) => d.bookable);
  const soloCotizar = abiertos.length > 0 && abiertos.every((d) => d.quote);
  const l = MESES[lang] ? lang : "en";
  return {
    ...(terms ? { terms } : {}),
    months: cal.months.map((m) => {
      const motivos = (["notice", "closed", "weekday", "validity"] as const).filter((k) => m.days.some((d) => d.why === k)).map((k) => textos.why[k]);
      return {
        month: m.month,
        label: monthLabel(m.month, copy),
        cells: monthGrid(m.days).map((c) => (c?.why ? { ...c, why: textos.why[c.why as keyof typeof textos.why] } : c)),
        ...(motivos.length ? { why: `${textos.prefix}: ${motivos.join(", ")}.` } : {}),
        ...(cal.terms && m.days.some((d) => d.bookable && d.quote) ? { quote: textos.quote } : {}),
      };
    }),
    weekdays: copy.weekdays,
    currency: cal.currency,
    start: cal.start,
    copy: { title: copy.title, note: soloCotizar ? NOTA_COTIZAR[l] : cal.porGrupo ? NOTA_GRUPO[l] : copy.note, closed: copy.closed, prev: copy.prev, next: copy.next, quote: copy.quote },
  };
}
