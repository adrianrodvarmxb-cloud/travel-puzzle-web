/**
 * Ola 8, PR 4c · Bandera de la reserva automática de Tangol tras la retención (REQ-10566).
 * Solo "true" la enciende; cualquier otro valor (o ausente) la deja apagada y el aviso «held» se queda como hoy:
 * correos de REQ-3482 y el equipo reserva a mano. Puro.
 */
// REQ-10566
export function isTangolReserveOn(value: string | undefined): boolean {
  return value === "true";
}
