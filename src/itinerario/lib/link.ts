/** Puro · REQ-12281: enlace privado del itinerario (folio firmado) e interruptor; REQ-12279: estado de cada reserva. */
import { signLink, verifyLink } from "@/reviews/lib/customer-review";
import type { EstadoPieza } from "./view";

/** Interruptor en código (el Worker está en el tope de 128 variables). Encender: OK visual del PO y turno de publicación. */
// REQ-12281
export const ITINERARIO_ON: boolean = false;

const TTL_MS = 365 * 24 * 3600_000;
const carga = (ref: string) => `itinerario:${ref}`;

// REQ-12281
export async function rutaItinerario(ref: string, secret: string, now: Date): Promise<string> {
  const exp = now.getTime() + TTL_MS;
  return `itinerario/${ref}?e=${exp}&s=${await signLink(secret, carga(ref), exp)}`;
}

// REQ-12281
export function enlaceValido(ref: string, exp: number, sig: string, secret: string, now: Date): Promise<boolean> {
  return verifyLink(secret, carga(ref), exp, sig, now);
}

// REQ-12279
export function estadoDeSolicitud(status: string, operador: string | undefined): EstadoPieza {
  if (operador === "CANCELLED" || /cancel|refund|failed|expired/.test(status)) return "cancelada";
  return status === "paid" || status === "confirmed" || operador === "CONFIRMED" ? "confirmada" : "pendiente";
}
