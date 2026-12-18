/**
 * REQ-11174 · Ficha de Extime → producto de TourCMS. Desde la V9 (19 mar 2026) cada programa de Extime trae el
 * «ID TCMS» del producto; el archivo de carga lo guarda en `source` («… TCMS 174 …») y la ficha vive como Trip
 * `ext-<ref>` (idFor de src/trips/lib/bulk-import.ts). El mapa ref → ID está en src/tourcms/data/extime-tcms.json. Puro.
 */

/** ID TCMS dentro del texto de la fuente del programa; null si no lo trae. */
// REQ-11174
export function tcmsDeFuente(source: string): number | null {
  const m = /\bTCMS\s*(\d+)\b/.exec(source);
  const n = m ? Number(m[1]) : 0;
  return n > 0 ? n : null;
}

/** ID del producto en TourCMS para una ficha de Extime (`ext-vam` → 174); null si no es de Extime o no está en el mapa. */
// REQ-11174
export function extimeTourIdParaTrip(tripId: string, mapa: Record<string, number>): number | null {
  const m = /^ext-([a-z0-9]+)$/.exec(tripId);
  if (!m) return null;
  const ref = m[1].toUpperCase();
  return Object.prototype.hasOwnProperty.call(mapa, ref) ? mapa[ref] : null;
}
