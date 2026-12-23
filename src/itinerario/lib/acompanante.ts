/** Puro · REQ-12288: lo que ve un acompañante: días, horarios y mapas; sin folios, nombre, hotel ni mensajes del guía. */
import type { Dia } from "./view";

export function paraAcompanante<T extends { nombre: string; dias: Dia[] }>(it: T): T {
  return { ...it, nombre: "", dias: it.dias.map((d) => ({ ...d, piezas: d.piezas.map((p) => ({ ...p, ref: "", hotel: null, avisos: [] })) })) };
}

/** Última fecha del viaje (para la vigencia del enlace); null sin actividades. */
export function ultimaFecha(dias: Dia[]): string | null {
  return dias.flatMap((d) => [d.fecha, ...d.piezas.flatMap((p) => p.fechaFin ?? [])]).sort().at(-1) ?? null;
}
