/** Puro · REQ-12281: enlace privado del itinerario (folio firmado) e interruptor; REQ-12279: estado de cada reserva. */
import { signLink, verifyLink } from "@/reviews/lib/customer-review";
import type { EstadoPieza } from "./view";

/** Interruptor en código (el Worker está en el tope de 128 variables). Encendido por el PO (24-12-2026). */
// REQ-12281 REQ-12495
export const ITINERARIO_ON: boolean = true;
/** El WhatsApp a quien solo reservó free tour espera la casilla de permiso (REQ-11710; dictamen del 24-12-2026). */
// REQ-12495
export const ITINERARIO_FREETOUR_WA_ON: boolean = false;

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

/**
 * REQ-12288: enlace de acompañante. El folio va cifrado (AES-GCM) para que no se lea en la URL; vence 7 días después de la
 * última fecha del viaje. Sin tabla: no se puede anular antes (riesgo aceptado por el PO en la tarjeta, 23-12-2026).
 */
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const llave = async (secret: string) => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`acompanante:${secret}`)), "AES-GCM", false, ["encrypt", "decrypt"]);

export const venceAcompanante = (ultimaFecha: string): string => new Date(Date.parse(`${ultimaFecha}T00:00:00Z`) + 7 * 24 * 3600_000).toISOString().slice(0, 10);

// REQ-12288
export async function tokenAcompanante(ref: string, vence: string, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await llave(secret), new TextEncoder().encode(`${ref}|${vence}`)));
  return b64(new Uint8Array([...iv, ...c]));
}

/** El folio del token; null si está alterado o vencido. */
// REQ-12288
export async function leerAcompanante(token: string, secret: string, now: Date): Promise<{ ref: string; vence: string } | null> {
  if (!secret) return null; // sin secreto la llave sería pública
  try {
    const u = unb64(token);
    const p = await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.slice(0, 12) }, await llave(secret), u.slice(12));
    const [ref, vence] = new TextDecoder().decode(p).split("|");
    return ref && now.toISOString().slice(0, 10) <= vence ? { ref, vence } : null;
  } catch {
    return null;
  }
}

// REQ-12279
export function estadoDeSolicitud(status: string, operador: string | undefined): EstadoPieza {
  if (operador === "CANCELLED" || /cancel|refund|failed|expired/.test(status)) return "cancelada";
  return status === "paid" || status === "confirmed" || operador === "CONFIRMED" ? "confirmada" : "pendiente";
}

// REQ-12283
export function estadoDeFreetour(status: string): EstadoPieza {
  if (status === "active") return "confirmada";
  return /^(cancell?ed|rejected|expired|failed|refunded)$/.test(status) ? "cancelada" : "pendiente";
}

/** «closed» es genérico: cancelada, terminada o cotización descartada (null: no es compra). */
// REQ-12495
export function estadoDeCerrada(notas: string, pagos: string[]): EstadoPieza | null {
  if (/Cancelada por el titular/.test(notas) || pagos.some((p) => p === "refunded" || p === "released")) return "cancelada";
  return pagos.includes("paid") ? "confirmada" : null;
}
