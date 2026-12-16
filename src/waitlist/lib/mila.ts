/**
 * REQ-11420 · Aviso por WhatsApp de la lista de espera: lo manda Mila (zoefel-mila REQ-101, POST /api/avisos/lista-espera)
 * desde el número del negocio. Sin variable nueva (tope de 128): el origen de MILA_AVISOS_URL + la ruta, firmado con
 * MILA_AVISOS_SECRET, como el aviso de reserva (REQ-11319). Puro.
 */
import type { EntryRow } from "../repo";

// REQ-11420
export function urlAvisosListaEspera(milaAvisosUrl: string | undefined): string | null {
  try {
    const u = new URL(milaAvisosUrl ?? "");
    return u.protocol === "https:" ? `${u.origin}/api/avisos/lista-espera` : null;
  } catch { return null; }
}

export interface CuerpoListaEsperaMila {
  negocio: "travel-puzzle"; id: string; oferta: number; telefono: string; idioma: "es" | "en"; nombre: string; tour: string;
  fecha: string; hora?: string; enlace: string; vence: string;
}

const corta = (s: string | null | undefined, max: number) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Lo que Mila espera (su Zod es estricto); null si falta algo y no se puede avisar por WhatsApp. */
// REQ-11420
export function cuerpoListaEspera(e: Pick<EntryRow, "id" | "whatsapp" | "idioma" | "nombre" | "titulo" | "fecha" | "hora">, o: { oferta: number; enlace: string; vence: string }): CuerpoListaEsperaMila | null {
  const tel = (e.whatsapp ?? "").replace(/\D/g, "");
  const nombre = corta(e.nombre, 60);
  const tour = corta(e.titulo, 200);
  if (!/^[A-Za-z0-9-]{4,64}$/.test(e.id) || tel.length < 10 || tel.length > 15 || !nombre || tour.length < 2) return null;
  if (!/^https:\/\//.test(o.enlace) || o.enlace.length > 300 || !Number.isInteger(o.oferta) || o.oferta < 1 || o.oferta > 50) return null;
  return {
    negocio: "travel-puzzle", id: e.id, oferta: o.oferta, telefono: tel, idioma: e.idioma === "en" ? "en" : "es", nombre, tour, fecha: e.fecha,
    ...(e.hora && /^([01]\d|2[0-3]):[0-5]\d$/.test(e.hora) ? { hora: e.hora } : {}), enlace: o.enlace, vence: new Date(o.vence).toISOString(),
  };
}

/** Mila contesta { ok, enviado, motivo }: solo «enviado: true» cuenta como aviso por WhatsApp. */
export const milaLoMando = (r: unknown) => (r as { enviado?: unknown } | null)?.enviado === true;
