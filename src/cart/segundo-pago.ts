/**
 * REQ-11738 · En qué va el segundo pago de cada tour que cobra su operador: ya pagado (sale del carrito), empezado sin
 * terminar (se continúa con su mismo enlace, no se reserva dos veces) o por empezar. Todo llega por parámetro.
 */
import { idDeLinea } from "./autorizar";
import type { ServerCartLine } from "./lib/server-store";

export interface ReservaEvento { status: string; paymentStatus: string | null; manageToken: string }
export interface SegundosPagos { pagadas: ServerCartLine[]; /** Por `idDeLinea`. */ continuar: Record<string, string> }

// REQ-11738
export async function segundosPagos(lines: readonly ServerCartLine[], email: string | null, reservas: (eventId: number, email: string) => Promise<ReservaEvento[]>): Promise<SegundosPagos> {
  const r: SegundosPagos = { pagadas: [], continuar: {} };
  if (!email) return r;
  for (const l of lines) {
    if (!l.evento) continue;
    const de = await reservas(l.evento.id, email.trim().toLowerCase());
    if (de.some((x) => x.paymentStatus === "paid" && x.status !== "canceled" && x.status !== "rejected")) r.pagadas.push(l);
    else {
      const abierta = de.find((x) => x.paymentStatus === "pending" && x.status === "pending_payment");
      if (abierta) r.continuar[idDeLinea(l)] = `/reserva/${encodeURIComponent(abierta.manageToken)}/pago/continuar`;
    }
  }
  return r;
}
