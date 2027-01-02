/**
 * REQ-12398 (PO, 26-12-2026, «Sí, construirlo así») · El carrito por pasos: un tour a la vez, con un solo botón. Del
 * itinerario y del estado de cada pieza a las tarjetas en orden, sus números y la frase de avance. Puro.
 */
import type { CartCopy } from "./copy";
import type { ItineraryItem, ItineraryView } from "./itinerary-view";

/** Lo que ya se pidió de una pieza; sin estado, está por elegirse. */
export interface EstadoLinea { estado: "confirmando" | "reservado"; href: string; /** «jueves 31 de diciembre» */ plazo?: string | null; /** Aviso que cambia lo que el cliente hace (p. ej. su banco no aprobó). */ nota?: string }
export interface Paso { item: ItineraryItem; dia: string; estado: "toca" | "sigue" | "confirmando" | "reservado" | "aparte"; /** Número a la vista; null con una sola pieza o si no se reserva aquí. */ n: number | null; hecho?: EstadoLinea; /** A dónde lleva «Lo quiero»; null = se autoriza en la tarjeta. */ href: string | null }
export interface PasosDelViaje { pasos: Paso[]; frase: string | null; total: number; /** Hay viajes de varios días. */ viajes: boolean }

// REQ-12398
export function pasosDelViaje(view: ItineraryView, o: { estados: Record<string, EstadoLinea>; /** Se autorizan en su tarjeta, por `key`. */ aqui: ReadonlySet<string>; hoy: string; c: CartCopy }): PasosDelViaje {
  const piezas = view.days.flatMap((d) => d.items.map((item) => ({ item, dia: d.label })));
  const conBoton = (i: ItineraryItem) => !!o.estados[i.key] || (i.date >= o.hoy && (o.aqui.has(i.key) || !!i.segundo || !!i.reservar));
  // Por fecha; lo que cobra su operador va al final (dictamen 22-12-2026: primero lo nuestro).
  const enOrden = [...piezas.filter((p) => conBoton(p.item) && !p.item.segundo), ...piezas.filter((p) => conBoton(p.item) && p.item.segundo)];
  const total = enOrden.length, viajes = enOrden.some((p) => (p.item.dias ?? 1) > 1);
  let toca: number | null = null;
  const pasos: Paso[] = enOrden.map(({ item, dia }, k) => {
    const hecho = o.estados[item.key];
    if (!hecho) toca ??= k;
    return { item, dia, n: total > 1 ? k + 1 : null, estado: hecho ? hecho.estado : toca === k ? "toca" : "sigue", ...(hecho ? { hecho } : {}), href: o.aqui.has(item.key) ? null : item.segundo?.href ?? item.reservar ?? null };
  });
  const listos = pasos.filter((p) => p.hecho).length, { c } = o;
  const frase = total < 2 ? null
    : listos === 0 ? (pasos.some((p) => p.item.segundo?.eur === 0) ? c.chosenFree : c.chosen)(total, viajes) // REQ-12539
    : listos < total ? c.progress(listos, total, viajes, total === 2 && toca === 1)
    : pasos.every((p) => p.estado === "reservado") ? c.allBooked(total, viajes) : c.allChosen;
  return { pasos: [...pasos, ...piezas.filter((p) => !conBoton(p.item)).map(({ item, dia }): Paso => ({ item, dia, estado: "aparte", n: null, href: null }))], frase, total, viajes };
}
