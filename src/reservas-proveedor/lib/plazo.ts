// Puro · REQ-11254 (plan REQ-11153, gate A firmado): plazo de respuesta del proveedor y sus recordatorios.
// Sin Date.now(): `ahora` llega por parámetro.

export const PLAZO_OMISION_HORAS = 24; // sin plazo en el convenio (Airbnb, Booking, GYG)
export const MARGEN_HORAS = 24; // corte antes de que venza la retención de Stripe y antes del inicio del tour
export const ULTIMO_RECORDATORIO_HORAS = 2; // el último recordatorio, 2 h antes del corte (Withlocals)

import { captureBefore, inicioTour } from "./viaje";

const H = 3_600_000;
const ms = (v: string | Date) => (typeof v === "string" ? Date.parse(v) : v.getTime());

export type MotivoCorte = "plazo" | "retencion" | "tour";
export interface Corte { corteAt: string; motivo: MotivoCorte; /** el corte ya pasó o no deja tiempo: no se solicita, va a revisión */ sinTiempo: boolean }

/**
 * REQ-11254: corte = mínimo de (ahora + plazo del convenio o 24 h, capture_before − 24 h, inicio del tour − 24 h).
 * Una fecha ilegible no cuenta; si el corte cae en el pasado (o en este instante), `sinTiempo`.
 */
export function calcularCorte(p: { ahora: string | Date; plazoHoras: number | null; captureBefore?: string | null; inicioTour?: string | null }): Corte {
  const ahora = ms(p.ahora);
  const plazo = p.plazoHoras && p.plazoHoras > 0 ? p.plazoHoras : PLAZO_OMISION_HORAS;
  const candidatos: [number, MotivoCorte][] = [[ahora + plazo * H, "plazo"]];
  const retencion = p.captureBefore ? Date.parse(p.captureBefore) : NaN;
  if (Number.isFinite(retencion)) candidatos.push([retencion - MARGEN_HORAS * H, "retencion"]);
  const tour = p.inicioTour ? Date.parse(p.inicioTour) : NaN;
  if (Number.isFinite(tour)) candidatos.push([tour - MARGEN_HORAS * H, "tour"]);
  const [t, motivo] = candidatos.reduce((a, b) => (b[0] < a[0] ? b : a));
  return { corteAt: new Date(t).toISOString(), motivo, sinTiempo: t <= ahora };
}

/**
 * REQ-11376: el límite exterior de una solicitud que espera el «sí B-…» del PO: el corte sin el plazo del convenio
 * (retención − 24 h o tour − 24 h). Sus enlaces valen hasta ahí; el corte real se recalcula al salir el borrador.
 */
export function limiteExterior(ahora: Date, heldAt: Date | undefined, v: { date: string; time: string }): string {
  return calcularCorte({ ahora, plazoHoras: 24 * 7, captureBefore: captureBefore(heldAt ?? ahora), inicioTour: inicioTour(v) }).corteAt;
}

export interface Recordatorio { en: string; /** el último: escalar por WhatsApp o teléfono al contacto del expediente */ escalar: boolean }

/**
 * REQ-11254: recordatorios a la mitad del plazo y 2 h antes del corte; el último marca «escalar».
 * Si la mitad cae en o después del último, solo queda el último. Los que caen antes del envío no salen.
 */
export function programarRecordatorios(p: { enviadaAt: string; corteAt: string }): Recordatorio[] {
  const ini = Date.parse(p.enviadaAt);
  const fin = Date.parse(p.corteAt);
  if (!Number.isFinite(ini) || !Number.isFinite(fin) || fin <= ini) return [];
  const ultimo = fin - ULTIMO_RECORDATORIO_HORAS * H;
  const mitad = ini + (fin - ini) / 2;
  const lista: Recordatorio[] = [];
  if (mitad < ultimo) lista.push({ en: new Date(mitad).toISOString(), escalar: false });
  if (ultimo > ini) lista.push({ en: new Date(ultimo).toISOString(), escalar: true });
  return lista;
}

export type Siguiente = { tipo: "esperar" } | { tipo: "recordar"; numero: number; escalar: boolean } | { tipo: "vencida" };

// REQ-11254: qué toca ahora con una solicitud sin respuesta (el cron lo preguntará en el PR 3).
export function siguientePaso(p: { enviadaAt: string; corteAt: string; recordatoriosEnviados: number; ahora: string | Date }): Siguiente {
  const ahora = ms(p.ahora);
  if (ahora >= Date.parse(p.corteAt)) return { tipo: "vencida" };
  const lista = programarRecordatorios(p);
  const debidos = lista.filter((r) => Date.parse(r.en) <= ahora).length;
  if (debidos > p.recordatoriosEnviados) {
    const r = lista[debidos - 1];
    return { tipo: "recordar", numero: debidos, escalar: r.escalar };
  }
  return { tipo: "esperar" };
}
