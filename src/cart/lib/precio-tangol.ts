/**
 * REQ-12391 · Precio de un tour de Tangol dentro del carrito: el mismo total que cobra su página de reserva (tarifa del
 * día para ese tamaño de grupo, o una sola tarifa si es por grupo). Sin opción elegida va la más barata que cubre al
 * grupo y la línea dice cuál es. El menor paga como adulto porque el carrito no pide edades (REQ-11166). Puro.
 */
import { horaSalida } from "@/tangol/lib/hora"; // REQ-12392
import { tangolDateOptions, tangolPeopleQuote } from "@/booking/lib/tangol-steps";
import type { TangolRates } from "@/tangol/lib/schemas";
import type { PedidoViaje, PrecioViaje } from "./precio-viaje";

/** `rates` null = Tangol no contestó: la línea queda por cotizar, nunca con un precio que no se va a cobrar. */
// REQ-12391
export function precioTangol(rates: TangolRates | null, p: PedidoViaje, now: Date): PrecioViaje {
  if (!rates) return { ok: true, amount: null, detalle: "" };
  const dia = tangolDateOptions(rates, p.date, { now });
  if (!dia.length) return { ok: false, motivo: "fecha" };
  const opciones = p.optionId ? dia.filter((o) => o.code === p.optionId) : dia;
  if (!opciones.length) return { ok: false, motivo: "cambio" };
  const mejor = opciones
    .map((o) => ({ o, q: tangolPeopleQuote(rates, { date: p.date, option: o.code, adults: p.adults + p.children, children: 0, infants: 0 }) }))
    .filter((x) => x.q.ok && x.q.total !== null && x.q.currency)
    .sort((a, b) => a.q.total! - b.q.total!)[0];
  if (!mejor) return { ok: true, amount: null, detalle: "" };
  const salida = horaSalida(mejor.o.startTime);
  const hora = salida && !mejor.o.name.includes(salida) ? ` ${salida}` : "";
  return { ok: true, amount: mejor.q.total, currency: mejor.q.currency!, detalle: dia.length > 1 ? ` · ${mejor.o.name}${hora}` : "" };
}
