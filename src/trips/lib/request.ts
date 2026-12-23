/** Solicitudes de cotización (gate M): calendario, estimado y folio. Puro. */
import { seasonFor, type Season } from "./pricing";
import { dayPrice, isOffered, type DayAvailability } from "./day-price";
import { minorUnits } from "./minors";

// REQ-117: "paid" lo pone el webhook de Stripe (también se puede elegir a mano).
export const REQUEST_STATUSES = ["new", "contacted", "quoted", "held", "paid", "closed"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = { new: "Nueva", contacted: "En contacto", quoted: "Cotizada", held: "Tarjeta retenida", paid: "Pagada", closed: "Cerrada" };

interface Availability extends Omit<DayAvailability, "seasons"> { slots: { time: string; capacity: number | null }[]; seasons?: Season[] }

/** ¿Se puede pedir esa fecha? Día de la semana abierto, no cerrada, futura y con el aviso mínimo. */
export function isDateOpen(date: string, av: Availability, minNoticeHours: number, now: Date): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T23:59:59Z`);
  if (Number.isNaN(d.getTime())) return false;
  if (d.getTime() - now.getTime() < minNoticeHours * 3600_000 || d.getTime() < now.getTime()) return false;
  // REQ-3454: cierre, días de salida (también por periodo) y vigencia del tarifario.
  return isOffered(date, { ...av, seasons: av.seasons ?? [] });
}

export function availableTimes(date: string, av: Availability, minNoticeHours: number, now: Date): string[] {
  return isDateOpen(date, av, minNoticeHours, now) ? av.slots.map((s) => s.time).sort() : [];
}

/** Estimado: adultos (+ suplemento de temporada) + niños + infantes. Sin precio de adulto, null; sin precio de niño o infante, pagan como adulto (REQ-11166). */
export function estimate(
  option: { adult: number | null; child: number | null; infant: number | null } | null,
  pax: { adults: number; children: number; infants: number },
  date: string,
  seasons: Season[]
): number | null {
  if (!option || option.adult === null) return null;
  const sup = seasonFor(date, seasons)?.supplement ?? 0;
  const m = minorUnits(option, option.adult + sup); // REQ-11166: sin tarifa del proveedor, el menor paga como adulto
  return pax.adults * (option.adult + sup) + pax.children * m.child + pax.infants * m.infant;
}

/**
 * REQ-3454: estimado con el precio del día (temporada + recargos que se suman, por opción).
 * Un día «por confirmar» (G3) o sin precio de adulto no se estima. Sin campos nuevos = `estimate`.
 */
export function estimateFor(
  option: { id: string; adult: number | null; child: number | null; infant: number | null } | null,
  pax: { adults: number; children: number; infants: number },
  date: string,
  av: DayAvailability,
  grupo = false // REQ-11962: el precio es del grupo entero
): number | null {
  if (!option || option.adult === null) return null;
  const day = dayPrice(date, { ...av, validFrom: null, validTo: null, closedDates: [], weekdays: [], weekdayRules: [] }, option);
  if (day.status !== "open") return null;
  if (grupo) return day.adult;
  const m = minorUnits(option, day.adult); // REQ-11166
  return pax.adults * day.adult + pax.children * m.child + pax.infants * m.infant;
}

/** Folio legible: SOL-AAAAMMDD-XXXX. */
export function requestRef(now: Date, random: string): string {
  const d = now.toISOString().slice(0, 10).replace(/-/g, "");
  return `SOL-${d}-${random.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase()}`;
}

/** REQ-11654: el folio solo choca por su sufijo de 4 caracteres; cualquier otro error único (u otra falla) no se reintenta. */
const esChoqueDeFolio = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  return /unique constraint failed/i.test(m) && /\(`ref`\)|TripRequest\.ref\b/.test(m);
};

/**
 * REQ-11654: guarda la solicitud con un folio nuevo si el que tocó ya existe. El folio SOL-AAAAMMDD-XXXX deja 65 536
 * por día: con el volumen de una nota en medios un choque es probable (la carga de staging lo encontró a 210 por día).
 * Devuelve el folio con que se guardó; a los `intentos` choques, o ante otro error, el error sube.
 */
// REQ-11654
export async function guardarConFolioUnico(nuevo: () => string, guardar: (ref: string) => Promise<unknown>, intentos = 4): Promise<string> {
  for (let i = 1; ; i++) {
    const ref = nuevo();
    try {
      await guardar(ref);
      return ref;
    } catch (e) {
      if (i >= intentos || !esChoqueDeFolio(e)) throw e;
      console.warn(`[solicitudes] folio repetido ${ref}; se usa otro (intento ${i + 1})`);
    }
  }
}
