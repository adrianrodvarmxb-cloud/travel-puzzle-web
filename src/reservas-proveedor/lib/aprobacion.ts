// Puro · REQ-11259 (plan REQ-11153, gate B firmado): las 3 primeras solicitudes de cada proveedor salen con el
// «sí B-…» del PO por WhatsApp; después salen solas al retener la tarjeta (con copia al PO).
import type { ConfigReserva } from "./config";

export const APROBACIONES_PREVIAS = 3;

export type Salida = "no_solicitar" | "pedir_si_po" | "directo";

// REQ-11259: qué hacer con una solicitud nueva según el modo del proveedor.
export function decidirSalida(c: Pick<ConfigReserva, "reservaModo" | "aprobadasPrevias"> | null): Salida {
  if (!c || c.reservaModo === "apagado") return "no_solicitar";
  if (c.reservaModo === "directo") return "directo";
  return c.aprobadasPrevias < APROBACIONES_PREVIAS ? "pedir_si_po" : "directo";
}

// REQ-11259: estado inicial de la solicitud (lo que necesita «sí» del PO espera en 'pendiente_aprobacion').
export function estadoInicial(s: Salida): "pendiente_aprobacion" | "enviada" | null {
  return s === "pedir_si_po" ? "pendiente_aprobacion" : s === "directo" ? "enviada" : null;
}
