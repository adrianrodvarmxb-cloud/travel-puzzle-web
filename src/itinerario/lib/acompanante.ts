/** Puro · REQ-12288: lo que ve un acompañante: días, horarios y mapas; sin folios, nombre, hotel ni mensajes del guía. */
import type { Dia } from "./view";

export function paraAcompanante<T extends { nombre: string; dias: Dia[] }>(it: T, vence = "9999-12-31"): T {
  // Solo el viaje que se compartió: nada que empiece después de su última fecha (vence - 7 días).
  const hasta = vence.startsWith("9999") ? vence : new Date(Date.parse(`${vence}T00:00:00Z`) - 7 * 24 * 3600_000).toISOString().slice(0, 10);
  return { ...it, nombre: "", dias: it.dias.filter((d) => d.fecha <= hasta).map((d) => ({ ...d, piezas: d.piezas.map((p) => ({ ...p, ref: "", hotel: null, avisos: [], extras: null, voucher: null, calendario: null })) })) };
}

/** Última fecha del viaje (para la vigencia del enlace); null sin actividades. */
export function ultimaFecha(dias: Dia[]): string | null {
  return dias.flatMap((d) => [d.fecha, ...d.piezas.flatMap((p) => p.fechaFin ?? [])]).sort().at(-1) ?? null;
}
