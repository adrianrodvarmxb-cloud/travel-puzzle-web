/**
 * REQ-10979 (ola 15, REQ-1560/1562/1563): los viajes propios de /tours (`ownTrips`) viajan compactos al navegador.
 * Medición del 1-12-2026: eran 340 KB de los 410 KB del payload RSC; solo `dates` pesaba 126 KB.
 * - Las fechas van como tramos de días seguidos `[inicio, días]` y se reconstruyen igual en el navegador.
 * - No viajan `agencyId` ni `dayTrip` (los usa el servidor, no la página).
 * - Los «no» (`freeCancel`, `private`, `hotelPickup`) y `durationMinutes` cuando sale de los días se omiten y vuelven al desempacar.
 * Puro: sin base, sin `fetch`, sin `Intl`.
 */
import type { TripCard } from "@/trips/public-load";

export type DateRun = [start: string, days: number];

export interface PackedTrip extends Omit<TripCard, "dates" | "agencyId" | "dayTrip" | "freeCancel" | "private" | "hotelPickup" | "durationMinutes"> {
  dateRuns?: DateRun[];
  freeCancel?: true;
  private?: true;
  hotelPickup?: true;
  durationMinutes?: number | null;
}

/** REQ-10979: lo que viaja de cada viaje (con todos los opcionales presentes). */
export const PACKED_TRIP_FIELDS = [
  "id", "path", "code", "kind", "title", "summary", "image", "countries", "places", "cities", "durationDays", "price",
  "priceFrom", "priceFromEur", "languages", "dateRuns", "group", "freeCancel", "createdAt", "durationMinutes",
  "mapPoint", "currency", "provider", "formato",
] as const;

const DAY_MS = 864e5;
const dayNum = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const isoOf = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

// REQ-10979
export function packDates(dates: readonly string[]): DateRun[] {
  const runs: DateRun[] = [];
  let prev = NaN;
  for (const d of dates) {
    const n = dayNum(d);
    const last = runs[runs.length - 1];
    if (last && n === prev + 1) last[1] += 1;
    else runs.push([d, 1]);
    prev = n;
  }
  return runs;
}

// REQ-10979
export function unpackDates(runs: readonly DateRun[] | undefined): string[] {
  const out: string[] = [];
  for (const [start, days] of runs ?? []) {
    const n = dayNum(start);
    out.push(start);
    for (let i = 1; i < days; i++) out.push(isoOf(n + i));
  }
  return out;
}

const minutesFromDays = (days: number | null) => (days ? days * 1440 : null);

// REQ-10979
export function packOwnTrips(cards: readonly TripCard[]): PackedTrip[] {
  return cards.map((t) => {
    const { dates, agencyId: _agency, dayTrip: _dayTrip, freeCancel, private: priv, hotelPickup, durationMinutes, ...rest } = t;
    const p: PackedTrip = { ...rest };
    if (dates.length) p.dateRuns = packDates(dates);
    if (freeCancel) p.freeCancel = true;
    if (priv) p.private = true;
    if (hotelPickup) p.hotelPickup = true;
    if (durationMinutes !== minutesFromDays(t.durationDays)) p.durationMinutes = durationMinutes;
    return p;
  });
}

// REQ-10979
export function unpackOwnTrips(packed: readonly PackedTrip[]): TripCard[] {
  return packed.map((p) => {
    const { dateRuns, freeCancel, private: priv, hotelPickup, durationMinutes, ...rest } = p;
    return {
      ...rest,
      dates: unpackDates(dateRuns),
      freeCancel: !!freeCancel, private: !!priv, hotelPickup: !!hotelPickup,
      durationMinutes: durationMinutes !== undefined ? durationMinutes : minutesFromDays(p.durationDays),
    };
  });
}
