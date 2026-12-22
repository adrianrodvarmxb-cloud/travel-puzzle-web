/**
 * REQ-11737 · «Resumen» del carrito: qué se paga aquí, qué no y el total. Puro. Con el cobro encendido, el total es el
 * de la autorización (`ResumenAutorizacion`), nunca otra suma; apagado, el total por moneda del itinerario.
 * REQ-11738: lo que cobra su operador en su página entra al gran total (en pesos aproximados) y se separa en `pagos`.
 */
import type { ResumenAutorizacion } from "@/cart/autorizar";
import { money, type ItineraryItem, type ItineraryView } from "./itinerary-view";

export type PagoCarrito = Pick<ResumenAutorizacion, "piezas" | "totalMxn">;
export interface ResumenCarrito {
  aqui: ItineraryItem[]; fuera: ItineraryItem[]; total: string;
  /** El total trae euros convertidos: lleva «aprox.». */
  aprox: boolean;
  /** Los dos pagos seguidos, cada uno con quién cobra y su moneda; null = un solo pago. */
  pagos: { nuestro: string; operador: string } | null;
  /** Política vigente de cada pieza que se paga aquí, por `key`. */
  politica: Record<string, string>;
}

const suma = (n: number[]) => Math.round(n.reduce((a, b) => a + b, 0) * 100) / 100;

// REQ-11737 REQ-11738
export function resumenCarrito(view: ItineraryView, pago: PagoCarrito | null): ResumenCarrito {
  const items = view.days.flatMap((d) => d.items);
  const segundos = items.flatMap((i) => (i.segundo ? [i.segundo] : []));
  const aprox = segundos.some((s) => s.mxn !== null);
  if (!pago) return { aqui: items, fuera: [], total: view.totals.join(" + "), aprox, pagos: null, politica: {} };
  const politica = Object.fromEntries(pago.piezas.map((p) => [p.itemId, p.politica]));
  const entra = (i: ItineraryItem) => i.key in politica || !!i.segundo;
  const nuestro = money(pago.totalMxn, "MXN"), operador = money(suma(segundos.map((s) => s.eur)), "EUR");
  return {
    aqui: items.filter(entra), fuera: items.filter((i) => !entra(i)), politica, aprox,
    total: segundos.length === 0 ? nuestro : aprox ? money(suma([pago.totalMxn, ...segundos.map((s) => s.mxn ?? 0)]), "MXN") : `${nuestro} + ${operador}`,
    pagos: segundos.length === 0 ? null : { nuestro, operador },
  };
}
