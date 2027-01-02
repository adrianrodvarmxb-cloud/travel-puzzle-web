/** REQ-10930 · Anexo 4.5: compartir (copiar o WhatsApp) y guardar como favorito local. Puro. */
import type { EleccionFicha } from "@/trips/eleccion";

// Apagado hasta el OK visual del PO (constante y no variable: el Worker está en el tope de 128).
export const COMPARTIR_GUARDAR_ON: boolean = false;

// REQ-10930
export function urlWhatsapp(titulo: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${titulo} ${url}`)}`;
}

// REQ-10930
export function leerFavoritos(guardado: string | null): string[] {
  try {
    const v: unknown = JSON.parse(guardado ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

// REQ-10930
export function alternarFavorito(lista: string[], ruta: string): string[] {
  return lista.includes(ruta) ? lista.filter((x) => x !== ruta) : [...lista, ruta];
}

/** El enlace de la ficha con lo elegido en el panel; `prefill.ts` (REQ-10820) lo vuelve a leer al abrirlo. */
// REQ-10930
export function enlaceConEleccion(href: string, e: EleccionFicha | null): string {
  if (!e) return href;
  const url = new URL(href);
  const elegido = { fecha: e.date, adultos: String(e.adults), ninos: String(e.children), opcion: e.optionId };
  for (const [k, v] of Object.entries(elegido)) {
    if (v) url.searchParams.set(k, v);
    else url.searchParams.delete(k);
  }
  return url.toString();
}
