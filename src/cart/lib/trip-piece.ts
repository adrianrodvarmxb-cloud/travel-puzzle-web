/**
 * REQ-11227 (opción B del PO, 11-12-2026: «ok opcion B»): «Arma tu viaje» también se abre después de solicitar un viaje
 * de agencia (antes solo tras reservar un free tour) y muestra los adicionales de ese viaje para pedirlos con Mila.
 * - Los datos llegan en la URL de la página de gracias (viaje, fecha, personas y folio); nada personal (ni nombre, ni
 *   correo, ni teléfono) y la página no lee la solicitud por folio.
 * - La pieza sale «Solicitada» (no «Confirmada») y con «Precio por confirmar».
 * - Proveedor no combinable (REQ-11186, p. ej. Extime): solo sus propios adicionales, sin carrusel de otros proveedores.
 * Puro: sin base, sin `fetch`, sin `process.env`.
 */
import { addonChoices, type AddonChoice, type AddonTexts } from "@/trips/lib/addon-pick";
import { esCombinable } from "./combinable";
import type { TripPiece } from "./page-model";
import type { ServerCartLine } from "./server-store";

export interface TripPieceQuery { tripId: string; date: string; adults: number; children: number; folio: string | null }

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const ID = /^[A-Za-z0-9_-]{1,40}$/;
const FOLIO = /^SOL-\d{8}-[A-Z0-9]{4}$/;
const int = (v: string, min: number, max: number, dflt: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : dflt;
};

/** Lee `?viaje=&fecha=&adultos=&ninos=&folio=`; sin viaje o fecha válidos, null. */
// REQ-11227
export function parseTripPieceQuery(sp: Record<string, string | string[] | undefined>): TripPieceQuery | null {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const tripId = one("viaje");
  const date = one("fecha");
  if (!ID.test(tripId) || !DATE.test(date)) return null;
  const folio = one("folio").toUpperCase();
  return { tripId, date, adults: int(one("adultos"), 1, 99, 2), children: int(one("ninos"), 0, 99, 0), folio: FOLIO.test(folio) ? folio : null };
}

/** Enlace de «Arma tu viaje» que arma la página de gracias tras la solicitud. */
// REQ-11227
export function tripPieceHref(q: TripPieceQuery): string {
  const p = new URLSearchParams({ viaje: q.tripId, fecha: q.date, adultos: String(q.adults), ninos: String(q.children) });
  if (q.folio) p.set("folio", q.folio);
  return `/arma-tu-viaje?${p.toString()}`;
}

export interface PublicTripForPiece {
  id: string; titleEs: string; status: string; cities: string[]; countries: string[]; agencyId: string | null; extras: unknown;
}

export interface TripPieceResult { piece: TripPiece; combinable: boolean; addons: AddonChoice[] }

/** La pieza del viaje solicitado y sus adicionales elegibles para esa fecha. Sin viaje publicado o sin ciudad, null. */
// REQ-11227
export function tripPieceFrom(trip: PublicTripForPiece | null, q: TripPieceQuery, texts?: AddonTexts[]): TripPieceResult | null {
  if (!trip || trip.status !== "published" || trip.id !== q.tripId) return null;
  const cityName = (trip.cities[0] ?? "").trim();
  if (!cityName) return null;
  const country = (trip.countries[0] ?? "").trim().toUpperCase();
  return {
    piece: {
      title: trip.titleEs, date: q.date, cityName, people: { adults: q.adults, children: q.children },
      country: /^[A-Z]{2}$/.test(country) ? country : null, status: "Solicitada", costLabel: "Precio por confirmar",
    },
    combinable: trip.agencyId ? esCombinable(trip.agencyId) : true,
    addons: addonChoices(trip.extras, { texts, date: q.date }).choices,
  };
}

/** Mensaje prellenado para pedir un adicional con Mila (con folio si lo hay; sin `[ref: …]` visible). */
// REQ-11227
export function addonRequestText(a: AddonChoice, tripTitle: string, folio: string | null): string {
  return folio
    ? `Hola, mi folio es ${folio}. Quiero agregar a mi viaje: ${a.name}.`
    : `Hola, quiero agregar a mi viaje «${tripTitle}»: ${a.name}.`;
}

/**
 * REQ-11723: con el viaje armado desde las fichas, la primera pieza (por fecha) da la ciudad, el día y las personas de los
 * complementos sugeridos. Sin ciudad (líneas viejas) o con un proveedor no combinable (REQ-11186), no hay sugerencias.
 */
// REQ-11723
export function origenDelCarrito(lines: readonly ServerCartLine[]): TripPiece | null {
  if (lines.some((l) => !esCombinable(l.provider))) return null;
  const l = lines.filter((x) => x.city).sort((a, b) => a.date.localeCompare(b.date))[0];
  return l ? { title: l.title, date: l.date, cityName: l.city!, country: l.country ?? null, people: { adults: l.adults, children: l.children } } : null;
}

/** REQ-11723: no se sugiere lo que ya está en el carrito; la ruta de un viaje termina en su clave (`…-fch-cn-c10-001`). */
// REQ-11723
export function sinLoAgregado<T extends { path: string }>(candidates: readonly T[], lines: readonly Pick<ServerCartLine, "ref">[]): T[] {
  return candidates.filter((c) => !lines.some((l) => c.path.endsWith(`-${l.ref}`)));
}
