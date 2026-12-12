/**
 * REQ-11329: estado de la reserva con el proveedor (tabla OctoBooking: Tangol y Big Bus OCTO) para el panel de solicitudes.
 * Pura: recibe la fila y devuelve qué pintar. Un estado o `delivery` desconocido no rompe el panel.
 */

export interface FilaReservaApi {
  provider: string;
  status: string;
  supplierReference: string | null;
  delivery: string | null;
}

export type TonoReserva = 'ok' | 'espera' | 'alerta' | 'neutro';

export interface EstadoReservaApi {
  proveedor: string;
  texto: string;
  tono: TonoReserva;
  numero: string | null;
  prueba: boolean;
}

const PROVEEDOR: Record<string, string> = { tangol: 'Tangol', 'bigbus-octo': 'Big Bus' };

const ESTADO: Record<string, { texto: string; tono: TonoReserva }> = {
  RESERVING: { texto: 'Reservando con el proveedor', tono: 'espera' },
  ON_HOLD: { texto: 'Apartada, sin confirmar', tono: 'espera' },
  CONFIRMED: { texto: 'Confirmada', tono: 'ok' },
  PENDING_REVIEW: { texto: 'Revisar a mano: sin respuesta clara del proveedor; la tarjeta sigue retenida', tono: 'alerta' },
  CONFIRM_FAILED: { texto: 'Confirmada en el proveedor, pero el cobro falló', tono: 'alerta' },
  FAILED: { texto: 'Falló la reserva', tono: 'alerta' },
  REJECTED: { texto: 'Rechazada por el proveedor; retención liberada', tono: 'neutro' },
  RELEASED: { texto: 'Apartado liberado', tono: 'neutro' },
  CANCELLED: { texto: 'Cancelada', tono: 'neutro' },
};

function esPrueba(delivery: string | null): boolean {
  if (!delivery) return false;
  try {
    return (JSON.parse(delivery) as { modoTest?: unknown })?.modoTest === true;
  } catch {
    return false;
  }
}

// REQ-11329
export function estadoReservaApi(fila: FilaReservaApi | null): EstadoReservaApi | null {
  if (!fila) return null;
  const e = ESTADO[fila.status] ?? { texto: fila.status, tono: 'neutro' as const };
  return {
    proveedor: PROVEEDOR[fila.provider] ?? fila.provider,
    texto: e.texto,
    tono: e.tono,
    numero: fila.supplierReference || null,
    prueba: esPrueba(fila.delivery),
  };
}

/** REQ-11329: la reserva más reciente de cada solicitud (un webhook repetido o un reintento dejan varias filas). */
// REQ-11329
export function ultimaPorSolicitud<T extends FilaReservaApi & { requestId: string; createdAt: string }>(filas: T[]): Map<string, T> {
  const m = new Map<string, T>();
  for (const f of filas) {
    const prev = m.get(f.requestId);
    if (!prev || f.createdAt > prev.createdAt) m.set(f.requestId, f);
  }
  return m;
}
