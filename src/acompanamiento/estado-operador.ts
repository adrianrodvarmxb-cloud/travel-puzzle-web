/**
 * REQ-11418 · REQ-11453 (frente #1206; INC-036): estado en vivo con el operador para el candado de recordatorios.
 * Tangol: `GetBookingDetails` con el OX solo primero (`consultarEstadoTangol`); Big Bus: GET /bookings/{uuid} de OCTO.
 * Raíz del dominio: los clientes entran por parámetro. Sin cliente → «unknown» (el recordatorio sale «sin verificar»).
 */
import { consultarEstadoTangol, type ConsultarDetalles } from "@/tangol/consulta-estado";
import { estadoOcto, PROVEEDOR_BIGBUS, PROVEEDOR_TANGOL, type EstadoOperador } from "./lib/candado-operador";
import type { ViajeCandidato } from "./viajes-correos";

export interface ClientesOperador {
  tangol: { getBookingDetails: ConsultarDetalles } | null;
  octo: () => Promise<{ getBooking(uuid: string): Promise<{ status?: string | null }> } | null>;
}

// REQ-11418 REQ-11453
export function estadoOperadorCon(c: ClientesOperador): (v: ViajeCandidato) => Promise<EstadoOperador> {
  return async (v) => {
    const r = v.reserva;
    if (r?.provider === PROVEEDOR_TANGOL && c.tangol && r.supplierReference) {
      const t = c.tangol;
      return (await consultarEstadoTangol((q) => t.getBookingDetails(q), { ref: v.ref, ox: r.supplierReference })).status;
    }
    if (r?.provider === PROVEEDOR_BIGBUS && r.uuid) {
      const octo = await c.octo();
      return octo ? estadoOcto((await octo.getBooking(r.uuid)).status) : "unknown";
    }
    return "unknown";
  };
}
