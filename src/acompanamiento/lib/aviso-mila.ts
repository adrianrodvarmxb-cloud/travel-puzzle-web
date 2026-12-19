/**
 * Puro · REQ-11415 · REQ-11416 (frente #1206; hallazgo REQ-11389; PO 13-12-2026 20:44 UTC «Sí, las 4 plantillas»): el
 * aviso a Mila (zoefel-mila POST /api/avisos/reserva, REQ-075 y REQ-100 de ese repo) después de una compra con API
 * (Tangol, Big Bus) y en los correos del acompañamiento (recordatorio, mañana del tour, reseña). El cuerpo lo arma
 * `cuerpoAvisoMila` (mismo contrato estricto que las reservas bajo solicitud); aquí solo se traduce la compra o el viaje.
 * El correo sigue siempre: Mila es un canal más, nunca el único.
 */
import type { AutoEmail } from "@/booking/lib/schedule";
import { idiomaCompra } from "@/i18n/lib/locales";
import { cuerpoAvisoMila, type CuerpoAvisoMila, type EstadoPostcompra } from "@/reservas-proveedor/lib/aviso-cliente";

export interface CompraMila {
  /** Folio del sitio (SOL-… / TP-…). */
  ref: string;
  telefono: string;
  idioma: "es" | "en" | "pt" | "fr" | "de" | "it"; // REQ-11541
  nombre: string;
  viaje: string;
  fecha?: string | null;
  hora?: string | null;
  personas?: number | null;
  /** Número de confirmación del operador (Tangol BookingConfirmation, Big Bus supplierReference). */
  confirmacion?: string | null;
  puntoEncuentro?: string | null;
}

/** REQ-11415: «confirmada» de una compra con API ya cobrada; null si falta el número, el teléfono o el folio no es SOL-/TP-. */
// REQ-11415
export function avisoMilaCompra(c: CompraMila): CuerpoAvisoMila | null {
  return cuerpoAvisoMila({ ...base(c), estado: "confirmada", confirmacion: c.confirmacion ?? null, cobrado: true });
}

/** REQ-11416: el correo del acompañamiento → el estado de Mila. */
export const ESTADO_MILA: Readonly<Record<AutoEmail, EstadoPostcompra>> = Object.freeze({ reminder48: "recordatorio", dayOf: "dia_tour", review: "resena" });

/** REQ-11416: marca propia (tabla de marcas de correos), para no repetir el mismo folio + estado. */
export const kindMila = (k: AutoEmail) => `mila_${ESTADO_MILA[k]}`;

/** REQ-11416: recordatorio del día anterior, día del tour o reseña; null si no cumple el contrato (p. ej. sin hora ni punto). */
// REQ-11416
export function avisoMilaViaje(k: AutoEmail, c: Omit<CompraMila, "confirmacion"> & { confirmacion?: string | null }): CuerpoAvisoMila | null {
  return cuerpoAvisoMila({ ...base(c), estado: ESTADO_MILA[k] });
}

const base = (c: Omit<CompraMila, "confirmacion">) => ({
  folio: c.ref, telefono: c.telefono ?? "", idioma: c.idioma, nombre: c.nombre, email: "", viaje: c.viaje,
  fecha: c.fecha ?? null, hora: c.hora ?? null, personas: c.personas ?? null, puntoEncuentro: c.puntoEncuentro ?? null,
});

/** REQ-11415: el cobro con OK del PO de una reserva de Tangol ya confirmada (mismo criterio que voucherCobroPO: CONFIRMED o CONFIRM_FAILED). */
// REQ-11415
export function avisoMilaCobroPO(
  s: { ref: string; phone: string; language: string; firstName: string; tripTitle: string; date: string; time: string | null; adults: number; children: number; infants: number },
  reservas: readonly { provider: string; status: string; supplierReference: string | null }[],
): CuerpoAvisoMila | null {
  const r = reservas.find((x) => x.provider === "tangol" && (x.status === "CONFIRMED" || x.status === "CONFIRM_FAILED") && x.supplierReference?.trim());
  if (!r) return null;
  return avisoMilaCompra({ ref: s.ref, telefono: s.phone, idioma: idiomaCompra(s.language) /* REQ-11541 */, nombre: s.firstName, viaje: s.tripTitle, fecha: s.date, hora: s.time,
    personas: s.adults + s.children + s.infants, confirmacion: r.supplierReference!.trim() });
}
