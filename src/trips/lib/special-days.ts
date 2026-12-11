/**
 * REQ-11228 (PO, 11-12-2026: «si hazlo así», marcar en el calendario los días con algo especial): un puntito en los días
 * del calendario del viaje donde aplica un recargo de temporada o de fecha (ya sumado al precio del día) o un adicional
 * ligado a fechas (obligatorio con `appliesOn`, como la cena de gala del 24 o 31 de diciembre, u opcional de temporada).
 * El detalle y la selección salen abajo, en el panel, al elegir la fecha (como GetYourGuide, Viator y Civitatis).
 * Puro: sin reloj, sin red.
 */
import type { CalendarViewModel } from "@/tours/lib/calendar-view";
import { daySupplement, type DayAvailability } from "./day-price";

export interface DatedExtra {
  name: string; required?: boolean; condition?: string;
  season?: { from: string; to: string };
  /** Días del año «MM-DD» en que aplica si el viaje los incluye (p. ej. ["12-24","12-31"]). */
  appliesOn?: string[];
}

const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Días «MM-DD» que cubre un viaje que sale `date` y dura `days` (mínimo 1). */
function coveredMonthDays(date: string, days: number | null | undefined): Set<string> {
  const out = new Set<string>();
  const n = Math.max(1, Math.min(120, days ?? 1));
  for (let i = 0; i < n; i++) out.add(addDays(date, i).slice(5));
  return out;
}

/** Adicionales con fecha que aplican si el viaje sale ese día (obligatorios con `appliesOn`; opcionales de temporada). */
// REQ-11228
export function datedExtrasOn(date: string, extras: unknown, durationDays?: number | null): DatedExtra[] {
  if (!Array.isArray(extras)) return [];
  const covered = coveredMonthDays(date, durationDays);
  return extras.filter((raw): raw is DatedExtra => {
    if (!raw || typeof raw !== "object" || typeof (raw as DatedExtra).name !== "string") return false;
    const x = raw as DatedExtra;
    if (Array.isArray(x.appliesOn) && x.appliesOn.some((md) => covered.has(md))) return true;
    return !!x.season && date >= x.season.from && date <= x.season.to;
  });
}

/** ¿Ese día lleva algo especial? (recargo del día > 0 o adicional con fecha). */
// REQ-11228
export function isSpecialDay(date: string, trip: { availability: DayAvailability; options: readonly { id: string }[]; extras?: unknown; durationDays?: number | null }): boolean {
  const sup = trip.options.some((o) => daySupplement(date, trip.availability, o.id) > 0) || (trip.options.length === 0 && daySupplement(date, trip.availability, "") > 0);
  return sup || datedExtrasOn(date, trip.extras, trip.durationDays).length > 0;
}

const LEGEND: Record<string, string> = {
  es: "Fecha con recargo o adicional especial; al elegirla ves el detalle abajo.",
  en: "Date with a surcharge or special add-on; pick it to see the details below.",
  pt: "Data com sobretaxa ou adicional especial; ao escolhê-la, você vê o detalhe abaixo.",
  fr: "Date avec supplément ou option spéciale ; choisissez-la pour voir le détail ci-dessous.",
  de: "Datum mit Zuschlag oder besonderem Extra; wähle es, um die Details unten zu sehen.",
  it: "Data con supplemento o extra speciale; sceglila per vedere i dettagli qui sotto.",
};

/** Marca con `special` los días ofrecidos que lo llevan y agrega la leyenda (solo si hay al menos uno). */
// REQ-11228
export function markSpecialDays(view: CalendarViewModel, isSpecial: (date: string) => boolean, lang: string): CalendarViewModel {
  let any = false;
  const months = view.months.map((m) => ({
    ...m,
    cells: m.cells.map((c) => {
      if (!c || !c.bookable || !isSpecial(c.date)) return c;
      any = true;
      return { ...c, special: true as const };
    }),
  }));
  return any ? { ...view, months, copy: { ...view.copy, special: LEGEND[lang] ?? LEGEND.en } } : view;
}
