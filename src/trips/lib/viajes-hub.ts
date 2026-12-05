/**
 * REQ-11034 (auditoría H34): /viajes y /viajes/{destino} no tienen página propia (daban 404). La canónica de los viajes
 * vive en /destinos (REQ-1349), así que responden 301: /viajes → /destinos; /viajes/{país} → /destinos/{iso2} si ese hub
 * existe; continente, «mundo», país sin hub o cualquier otro valor → /destinos. Puro.
 * Las fichas /viajes/{destino}/{slug} ya van con 301 a /destinos (middleware, REQ-092 gate 4) cuando su ciudad tiene página.
 */
import { COUNTRY_CODES } from "./geo";
import { destinationSlug } from "./public";

const BY_DESTINO = new Map(COUNTRY_CODES.map((code) => [destinationSlug([code]), code.toLowerCase()]));

// REQ-11034
export function viajesHubLocation(destino: string | null, countrySlugsWithHub: ReadonlySet<string>): string {
  const key = (destino ?? "").trim().toLowerCase().replace(/\/+$/, "");
  const iso = key ? BY_DESTINO.get(key) : undefined;
  return iso && countrySlugsWithHub.has(iso) ? `/destinos/${iso}` : "/destinos";
}
