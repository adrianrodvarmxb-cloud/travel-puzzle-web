/**
 * Puro · REQ-11415 · REQ-11416 (zoefel-mila REQ-100 v2; PO 16-12-2026, tarjeta «¿Mandamos a aprobar a Meta las plantillas
 * con foto, mapa y botones?» → «Sí, foto del tour y mapa»): lo que el sitio agrega al aviso a Mila para que el WhatsApp
 * lleve arriba la foto del viaje y el botón a la página del viajero, como los referentes. Sin I/O.
 * - foto: la primera del viaje (R2 → https://<sitio>/api/viajes/foto/<llave>, o la URL https si ya viene completa).
 * - enlace: ruta del sitio sin «/» inicial. La reseña abre su enlace firmado (/resenas/viaje?…, REQ-11405); lo demás, «Mi cuenta».
 * Si algo no sirve, no se agrega y Mila manda la versión de antes.
 */
import { IMAGE_KEY_RE, imageUrl } from "@/trips/lib/image";
import type { EstadoAviso } from "@/reservas-proveedor/lib/aviso-cliente";

export interface ExtrasAvisoMila { foto?: string; enlace?: string }

// Mismo formato que acepta Mila (src/catalogo/schemas/avisoReserva.schema.js).
const ENLACE = /^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+){0,4}(?:\?[A-Za-z0-9_.~%=&-]{1,400})?$/;
export const ENLACE_MI_CUENTA = "mi-cuenta/reservas";

/** REQ-11415: primera foto del viaje como URL https absoluta; undefined si no hay una que sirva. */
// REQ-11415
export function fotoDelViaje(imagesJson: unknown, siteUrl: string): string | undefined {
  let imgs: unknown = imagesJson;
  if (typeof imgs === "string") { try { imgs = JSON.parse(imgs); } catch { return undefined; } }
  const key = Array.isArray(imgs) ? String((imgs[0] as { key?: unknown } | undefined)?.key ?? "").trim() : "";
  if (/^https:\/\/\S+$/.test(key) && key.length <= 500) return key;
  const origen = siteUrl.replace(/\/+$/, "");
  if (!IMAGE_KEY_RE.test(key) || !/^https:\/\/[^/]+$/.test(origen)) return undefined;
  return `${origen}${imageUrl(key)}`;
}

/** REQ-11416: la ruta del botón; en la reseña, el enlace firmado (absoluto → ruta relativa al sitio). */
// REQ-11416
export function enlaceAviso(estado: EstadoAviso, resenaUrl: string | null | undefined, siteUrl: string, itinerario?: string | null): string | undefined {
  if (estado === "rechazada" || estado === "vencida") return undefined;
  if (estado === "resena") {
    const origen = siteUrl.replace(/\/+$/, "");
    const rel = resenaUrl && origen && resenaUrl.startsWith(`${origen}/`) ? resenaUrl.slice(origen.length + 1) : "";
    return ENLACE.test(rel) && rel.length <= 500 ? rel : undefined;
  }
  // REQ-12281: con el itinerario encendido, lo primero que abre el viajero es su itinerario.
  return itinerario && ENLACE.test(itinerario) && itinerario.length <= 500 ? itinerario : ENLACE_MI_CUENTA;
}

/** REQ-11415 · REQ-11416: los extras que caben en el contrato de Mila. */
// REQ-11415 REQ-11416
export function extrasAvisoMila(a: { estado: EstadoAviso; imagesJson?: unknown; resenaUrl?: string | null; siteUrl: string; itinerario?: string | null }): ExtrasAvisoMila {
  const out: ExtrasAvisoMila = {};
  const foto = fotoDelViaje(a.imagesJson, a.siteUrl);
  if (foto) out.foto = foto;
  const enlace = enlaceAviso(a.estado, a.resenaUrl, a.siteUrl, a.itinerario);
  if (enlace) out.enlace = enlace;
  return out;
}
