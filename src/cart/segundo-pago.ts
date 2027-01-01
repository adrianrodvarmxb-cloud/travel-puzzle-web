/**
 * REQ-11738 · En qué va el segundo pago de cada tour que cobra su operador: ya pagado (sale «Reservado», REQ-12398), empezado sin
 * terminar (se continúa con su mismo enlace, no se reserva dos veces) o por empezar. Todo llega por parámetro.
 */
import { idDeLinea } from "./autorizar";
import type { ServerCartLine } from "./lib/server-store";

export interface ReservaEvento { status: string; paymentStatus: string | null; manageToken: string }
export interface SegundosPagos { /** Por `idDeLinea`: su página de reserva. */ pagadas: Record<string, string>; continuar: Record<string, string> }

// REQ-11738
export async function segundosPagos(lines: readonly ServerCartLine[], email: string | null, reservas: (eventId: number, email: string) => Promise<ReservaEvento[]>): Promise<SegundosPagos> {
  const r: SegundosPagos = { pagadas: {}, continuar: {} };
  if (!email) return r;
  for (const l of lines) {
    if (!l.evento) continue;
    const de = await reservas(l.evento.id, email.trim().toLowerCase());
    // REQ-12540: un free tour no lleva pago; cuenta como reservado si su reserva sigue viva.
    const pagada = de.find((x) => (l.amount === 0 ? !["pending_payment", "unpaid"].includes(x.status) : x.paymentStatus === "paid") && x.status !== "canceled" && x.status !== "rejected");
    if (pagada) r.pagadas[idDeLinea(l)] = `/reserva/${encodeURIComponent(pagada.manageToken)}`;
    else {
      const abierta = de.find((x) => x.paymentStatus === "pending" && x.status === "pending_payment");
      if (abierta) r.continuar[idDeLinea(l)] = `/reserva/${encodeURIComponent(abierta.manageToken)}/pago/continuar`;
    }
  }
  return r;
}
