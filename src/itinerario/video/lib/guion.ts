/** Puro · REQ-12508: qué sale en el video. Solo fotos que el itinerario ya muestra (con permiso); nunca folios ni precios. */
import type { DetalleLang } from "@/acompanamiento/lib/detalle";
import { longDayIn } from "@/cart/lib/copy";
import type { Dia } from "@/itinerario/lib/view";

export const VIDEO_ON: boolean = false;
export const MAX_ESCENAS = 12;

export interface Escena { foto: string; titulo: string; fecha: string; credito: string | null }

// Un título puede traer un precio («desde $500 MXN»): se corta ahí.
const sinPrecio = (t: string) => t.replace(/\s*(?:desde\s+)?(?:\$|€|US\$)\s?[\d.,]+(?:\s?(?:MXN|USD|EUR))?.*$/i, "").trim() || "Travel Puzzle";

export function guionDeVideo(dias: readonly Dia[], lang: DetalleLang): Escena[] {
  const vistas = new Set<string>();
  return dias.flatMap((d) => d.piezas.flatMap((p) => {
    if (p.estado === "cancelada" || !p.foto || vistas.has(p.foto)) return [];
    vistas.add(p.foto);
    return [{ foto: p.foto, titulo: sinPrecio(p.titulo), fecha: longDayIn(d.fecha, lang), credito: p.credito }];
  })).slice(0, MAX_ESCENAS);
}
