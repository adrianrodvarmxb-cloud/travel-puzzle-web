/**
 * Puro · REQ-11181 (PO, 10-12-2026: «debe consultar políticas de cambio, reembolso o cancelación según cada proveedor y si
 * procede lo debe hacer ella; si no procede se le da la explicación al cliente»). Evalúa, con la política de la ficha (la que
 * el proveedor dio y el cliente aceptó al reservar, REQ-040), si hoy procede cancelar o cambiar y cuánto se devuelve.
 * Como Viator, GetYourGuide y Civitatis: cancelación gratis dentro del plazo; un cambio de fecha se trata como cancelar y
 * volver a reservar (sujeto a lugar), así que procede sin cargo solo dentro del plazo gratis. Sin reloj propio (`ahora`).
 */
import { inicioUtc } from "@/acompanamiento/lib/zona";
import { policyNote, type CancellationPolicy } from "@/trips/lib/cancel-policy";

export interface EvaluacionPolitica {
  /** Texto de la política para repetirle al cliente. */
  politica: string;
  diasAntes: number;
  cancelar: { procede: boolean; reembolsoPct: number; motivo: string };
  cambiar: { procede: boolean; motivo: string };
  /** REQ-11182 (retención, PO 10-12-2026): qué ofrecer antes de cancelar, solo lo que permiten los términos del proveedor. */
  retencion: string;
  /**
   * REQ-11331: la política es una nota del proveedor (depende de los servicios y del hotel): no se calcula porcentaje; se le
   * pide al proveedor el cálculo por escrito y al cliente solo se le devuelve lo que el proveedor devuelva (regla del PO, 11-12-2026).
   */
  segunProveedor?: true;
}

// REQ-11331: textos para Mila cuando la política es una nota del proveedor.
export const SEGUN_PROVEEDOR = {
  cancelar: "La devolución depende de los servicios y del hotel de tu reserva: le pedimos al operador el cálculo por escrito y te devolvemos solo lo que el operador devuelva.",
  cambiar: "Un cambio de fecha depende de los servicios y del hotel de tu reserva: le pedimos al operador por escrito si procede y si tiene costo, y te confirmamos por aquí antes de hacer nada.",
  retencion: "Antes de cancelar, explícale que la devolución depende de los servicios y del hotel, que le pedimos al operador el cálculo por escrito y que solo se devuelve lo que el operador devuelva; no prometas un porcentaje ni un cambio sin costo.",
} as const;

const HORA = 3600_000;

/** Porcentaje que se devuelve si se cancela con `horasAntes` de anticipación. */
// REQ-11181
export function reembolsoPct(p: CancellationPolicy, horasAntes: number): number {
  if (horasAntes <= 0) return 0;
  if (p.type === "standard") return horasAntes >= 24 ? 100 : 0;
  if (p.type === "none") return 0;
  const dias = horasAntes / 24;
  const ok = p.tiers.filter((t) => dias >= t.daysBefore).map((t) => t.refundPct);
  return ok.length ? Math.max(...ok) : 0;
}

export function textoPolitica(p: CancellationPolicy): string {
  const nota = policyNote(p, "es"); // REQ-11331
  if (nota) return nota;
  if (p.type === "standard") return "Cancelación sin cargo hasta 24 h antes de la salida; después no hay reembolso.";
  if (p.type === "none") return "Esta experiencia no es reembolsable.";
  const tiers = [...p.tiers].sort((a, b) => b.daysBefore - a.daysBefore);
  if (!tiers.length) return "Esta experiencia no es reembolsable.";
  return tiers.map((t) => `${t.refundPct}% de reembolso cancelando con ${t.daysBefore} días o más de anticipación`).join("; ") + "; fuera de eso, sin reembolso.";
}

/** Instante (ms) en que empieza el servicio, con la hora local del destino; sin zona conocida, la del centro de México (UTC-6). */
// REQ-12341
export function inicioServicio(date: string, time?: string, zona?: string | null): number {
  const hora = /^\d{2}:\d{2}$/.test(time ?? "") ? time! : "00:00";
  const utc = inicioUtc(date, hora, zona ?? null);
  return Date.parse(utc ? `${utc.replace(" ", "T")}Z` : `${date}T${hora}:00-06:00`);
}

/** `salida`: AAAA-MM-DD (y hora HH:MM si la hay) en la zona del destino. */
// REQ-11181
// REQ-11331
export function evaluarPolitica(p: CancellationPolicy, salida: { date: string; time?: string; zona?: string | null }, ahora: Date): EvaluacionPolitica {
  const inicio = inicioServicio(salida.date, salida.time, salida.zona); // REQ-12341
  const horasAntes = Number.isFinite(inicio) ? (inicio - ahora.getTime()) / HORA : -1;
  const pct = reembolsoPct(p, horasAntes);
  const politica = textoPolitica(p);
  const diasAntes = Math.max(0, Math.floor(horasAntes / 24));
  if (horasAntes <= 0) {
    return { politica, diasAntes: 0, retencion: "", cancelar: { procede: false, reembolsoPct: 0, motivo: "La fecha del servicio ya pasó o es hoy; ya no se puede cancelar ni cambiar." },
      cambiar: { procede: false, motivo: "La fecha del servicio ya pasó o es hoy." } };
  }
  // REQ-11331: con nota del proveedor no se calcula porcentaje: se le pide al proveedor el cálculo por escrito.
  if (policyNote(p, "es")) {
    return { politica, diasAntes, segunProveedor: true, retencion: SEGUN_PROVEEDOR.retencion,
      cancelar: { procede: true, reembolsoPct: 0, motivo: SEGUN_PROVEEDOR.cancelar },
      cambiar: { procede: false, motivo: SEGUN_PROVEEDOR.cambiar } };
  }
  // REQ-11182: retención como Viator/GetYourGuide, sin salirse de los términos del proveedor.
  const retencion = pct >= 100
    ? "Antes de cancelar, ofrécele cambiar de fecha sin costo (sujeto a lugar); si aun así quiere cancelar, procede con el 100 %."
    : pct > 0
      ? `Antes de cancelar, recuérdale que hoy solo se devuelve el ${pct} % y que la experiencia sigue en pie; no ofrezcas un cambio sin costo, porque los términos del proveedor no lo dan.`
      : "No hay reembolso ni cambio sin costo según los términos del proveedor: explícalo con empatía y recuérdale que su lugar sigue apartado.";
  return {
    politica, diasAntes, retencion,
    cancelar: pct > 0
      ? { procede: true, reembolsoPct: pct, motivo: pct >= 100 ? "Está dentro del plazo de cancelación sin cargo: se devuelve el 100 %." : `Según la política, cancelando hoy se devuelve el ${pct} %.` }
      : { procede: false, reembolsoPct: 0, motivo: `Según la política del proveedor, cancelando hoy (${diasAntes} días antes) ya no hay reembolso.` },
    cambiar: pct >= 100
      ? { procede: true, motivo: "Está dentro del plazo sin cargo: se puede cambiar de fecha, sujeto a lugar en la nueva fecha." }
      : { procede: false, motivo: "Fuera del plazo sin cargo, el proveedor no acepta cambios sin costo; se puede cancelar según la política." },
  };
}
