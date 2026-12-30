/**
 * REQ-11458 (PO, 16-12-2026: «El precio debe aparecer en la moneda que cobra el proveedor y en pesos con las reglas que
 * definimos»). Calendario de la ficha con el precio de cada día en pesos FINALES (la misma fórmula que cobra Stripe,
 * `pesosFinales` = `finalMXN`, REQ-11211) y, chico abajo, el precio en la moneda del proveedor. Puro.
 * Sin tipo de cambio, o si la moneda no se cobra con Stripe, queda como hoy (no se inventan pesos).
 * Bandera reversible: `MOSTRAR_MONEDA_PROVEEDOR` (money.ts) apaga solo la línea chica.
 */
import { MOSTRAR_MONEDA_PROVEEDOR, type FxRates } from "@/trips/lib/money";
import { pesosFinales } from "@/booking/lib/tangol-money";
import { calendarView, type CalendarViewModel } from "@/tours/lib/calendar-view";
import type { ProviderCalendar } from "@/tours/lib/provider-availability";

const NOTE: Record<string, string> = {
  es: "Precio por adulto de cada fecha, en pesos finales. La fecha se confirma al apartar.",
  en: "Price per adult for each date, final price in Mexican pesos. The date is confirmed when you book.",
  pt: "Preço por adulto em cada data, preço final em pesos mexicanos. A data se confirma na reserva.",
  de: "Preis pro Erwachsenen für jedes Datum, Endpreis in mexikanischen Pesos. Das Datum wird bei der Buchung bestätigt.",
  fr: "Prix par adulte pour chaque date, prix final en pesos mexicains. La date est confirmée à la réservation.",
  it: "Prezzo per adulto per ogni data, prezzo finale in pesos messicani. La data si conferma alla prenotazione.",
};

// REQ-11962
const NOTE_GRUPO: Record<string, string> = {
  es: "Precio por grupo de cada fecha, en pesos finales. La fecha se confirma al apartar.",
  en: "Price per group for each date, final price in Mexican pesos. The date is confirmed when you book.",
  pt: "Preço por grupo em cada data, preço final em pesos mexicanos. A data se confirma na reserva.",
  de: "Preis pro Gruppe für jedes Datum, Endpreis in mexikanischen Pesos. Das Datum wird bei der Buchung bestätigt.",
  fr: "Prix par groupe pour chaque date, prix final en pesos mexicains. La date est confirmée à la réservation.",
  it: "Prezzo per gruppo per ogni data, prezzo finale in pesos messicani. La data si conferma alla prenotazione.",
};
/** REQ-12351: cuando las opciones cuestan distinto, el precio del día es el de la más barata. */
const NOTE_DESDE: Record<string, string> = {
  es: "Precio más bajo por adulto de cada fecha, en pesos finales; cambia según la opción. La fecha se confirma al apartar.",
  en: "Lowest price per adult for each date, final price in Mexican pesos; it changes with the option. The date is confirmed when you book.",
  pt: "Preço mais baixo por adulto em cada data, preço final em pesos mexicanos; muda conforme a opção. A data se confirma na reserva.",
  de: "Niedrigster Preis pro Erwachsenen für jedes Datum, Endpreis in mexikanischen Pesos; er ändert sich je nach Option. Das Datum wird bei der Buchung bestätigt.",
  fr: "Prix le plus bas par adulte pour chaque date, prix final en pesos mexicains ; il change selon l'option. La date est confirmée à la réservation.",
  it: "Prezzo più basso per adulto per ogni data, prezzo finale in pesos messicani; cambia in base all'opzione. La data si conferma alla prenotazione.",
};

const miles = (n: number): string => {
  const fixed = Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toFixed(2);
  const [int, dec] = fixed.split(".");
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${dec ? `.${dec}` : ""}`;
};

/** «€84», «US$53»: corto para caber en la celda y sin confundirse con el «$» de los pesos. */
// REQ-11458
export function precioProveedorCorto(amount: number, currency: string): string {
  if (currency === "EUR") return `€${miles(amount)}`;
  if (currency === "USD") return `US$${miles(amount)}`;
  return `${currency} ${miles(amount)}`;
}

/** El calendario de la ficha: pesos finales grandes y la moneda del proveedor chica abajo. */
// REQ-11458
export function calendarViewFinal(cal: ProviderCalendar, fx: FxRates | null, lang: string, variosPrecios = false): CalendarViewModel {
  const notas = variosPrecios ? NOTE_DESDE : NOTE;
  const base = calendarView(cal, lang);
  const cur = cal.currency;
  if (!cur || cur === "MXN" || pesosFinales(1, cur, fx) === null) return base;
  const desde = new Map(cal.months.flatMap((m) => m.days).map((d) => [d.date, d.from] as const));
  if (![...desde.values()].some((v) => v !== null && v > 0)) return base; // REQ-11963: sin precios, la nota no promete ninguno
  return {
    ...base,
    currency: "MXN",
    copy: { ...base.copy, note: (cal.porGrupo ? NOTE_GRUPO : notas)[lang] ?? (cal.porGrupo ? NOTE_GRUPO : notas).en },
    months: base.months.map((m) => ({
      ...m,
      cells: m.cells.map((c) => {
        const from = c ? desde.get(c.date) ?? null : null;
        if (!c || c.price === null || from === null || !(from > 0)) return c;
        const mxn = pesosFinales(from, cur, fx);
        if (mxn === null) return c;
        return { ...c, price: `$${miles(mxn)}`, ...(MOSTRAR_MONEDA_PROVEEDOR ? { sub: precioProveedorCorto(from, cur) } : {}) };
      }),
    })),
  };
}
