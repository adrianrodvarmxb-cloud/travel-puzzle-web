/**
 * REQ-11737 · «Resumen» del carrito: qué se paga aquí, qué no y el total. Puro. Con el cobro encendido, el total es el
 * de la autorización (`ResumenAutorizacion`), nunca otra suma; apagado, el total por moneda del itinerario.
 */
import type { ResumenAutorizacion } from "@/cart/autorizar";
import { money, type ItineraryItem, type ItineraryView } from "./itinerary-view";

export type PagoCarrito = Pick<ResumenAutorizacion, "piezas" | "totalMxn">;
export interface ResumenCarrito { aqui: ItineraryItem[]; fuera: ItineraryItem[]; total: string; /** Política vigente de cada pieza que se paga aquí, por `key`. */ politica: Record<string, string> }

// REQ-11737
export function resumenCarrito(view: ItineraryView, pago: PagoCarrito | null): ResumenCarrito {
  const items = view.days.flatMap((d) => d.items);
  if (!pago) return { aqui: items, fuera: [], total: view.totals.join(" + "), politica: {} };
  const politica = Object.fromEntries(pago.piezas.map((p) => [p.itemId, p.politica]));
  return { aqui: items.filter((i) => i.key in politica), fuera: items.filter((i) => !(i.key in politica)), total: money(pago.totalMxn, "MXN"), politica };
}
