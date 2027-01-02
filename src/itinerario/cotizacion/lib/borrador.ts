/** Puro · REQ-12509: del texto de una cotización en PDF a un borrador que el equipo revisa. No inventa: sin «Día N» no hay días. */
export const COTIZACION_ON: boolean = false;
export const MAX_PDF_BYTES = 8_000_000;

export interface Dia { title: string; text: string }
export interface Borrador { itinerary: Dia[]; includes: string[]; excludes: string[] }

const DIA = /^(?:[Dd][IiÍí][Aa]|DÍA|[Dd][Aa][Yy])\s*\d{1,2}(?:\s*$|\s*[:.\-–—|]\s*(.*)$|\s+(?=[A-ZÁÉÍÓÚÑ¿¡])(.*)$)/;
const INCLUYE = /^(?:el (?:precio|viaje) )?(?:incluye|incluido|includes?|included)\s*:?$/i;
const NO_INCLUYE = /^(?:(?:el (?:precio|viaje) )?no incluye|no incluido|excluye|not included|excludes?)\s*:?$/i;
const limpia = (l: string) => l.replace(/^#{1,6}\s+/, "").replace(/\*\*|__/g, "").trim();

export function borradorDeTexto(texto: string): Borrador {
  const dias: { title: string; lineas: string[] }[] = [];
  const includes: string[] = [], excludes: string[] = [];
  let lista: string[] | null = null;
  for (const cruda of (texto ?? "").split(/\r?\n/)) {
    if (/^#{1,6}\s+page \d+$/i.test(cruda.trim())) continue;
    const l = limpia(cruda);
    if (!l) continue;
    const dia = DIA.exec(l);
    if (dia) { lista = null; dias.push({ title: (dia[1] ?? dia[2] ?? "").trim(), lineas: [] }); continue; }
    if (NO_INCLUYE.test(l)) { lista = excludes; continue; }
    if (INCLUYE.test(l)) { lista = includes; continue; }
    if (lista) lista.push(l.replace(/^[•\-*·✓✔]\s*/, "").slice(0, 300));
    else dias.at(-1)?.lineas.push(l);
  }
  return {
    // Los topes son los del esquema del viaje (trips/schemas/trip.ts).
    itinerary: dias.slice(0, 120).map((d, i) => ({ title: (d.title || `Día ${i + 1}`).slice(0, 140), text: d.lineas.join("\n").slice(0, 3000) })),
    includes: includes.slice(0, 60),
    excludes: excludes.slice(0, 60),
  };
}

export const parseDias = (texto: string): Dia[] => borradorDeTexto(texto).itinerary;
export const diasATexto = (d: readonly Dia[]): string => d.map((x, i) => `Día ${i + 1}: ${x.title}\n${x.text}`.trim()).join("\n\n");
