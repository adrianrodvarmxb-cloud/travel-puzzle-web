/**
 * REQ-11737, REQ-11738 · «Lo que cuesta tu viaje»: el total y, si hay algo que cobra su operador en euros, cuánto cobra
 * cada quien (dictamen 22-12-2026, condiciones 1 y 3). Puro; los montos salen del itinerario, que ya trae el precio de hoy.
 */
import { money, type ItineraryView } from "./itinerary-view";

export interface ResumenCarrito {
  total: string;
  /** El total trae euros convertidos: lleva «aprox.». */
  aprox: boolean;
  /** Quién cobra cada parte; null = todo lo cobra Travel Puzzle. `nuestro` vacío = todo lo cobra el operador. */
  cobran: { nuestro: string; operador: string } | null;
}

// REQ-11737 REQ-11738
export function resumenCarrito(view: ItineraryView): ResumenCarrito {
  const segundos = view.days.flatMap((d) => d.items).flatMap((i) => (i.segundo && i.segundo.eur > 0 ? [i.segundo] : []));
  const eur = Math.round(segundos.reduce((s, x) => s + x.eur, 0) * 100) / 100;
  return {
    total: view.totals.join(" + ") || money(0, "MXN"), aprox: segundos.some((s) => s.mxn !== null),
    cobran: segundos.length === 0 ? null : { nuestro: view.propio.join(" + "), operador: money(eur, "EUR") },
  };
}
