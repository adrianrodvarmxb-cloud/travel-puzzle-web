/**
 * REQ-11723 · Precio de un viaje de agencia dentro del carrito, con las mismas reglas de su solicitud (`submitRequest`):
 * la fecha tiene que estar abierta, el precio es el de esa fecha y esa opción, y los adicionales elegidos suman.
 * Un adicional sin precio exacto («a consultar» o «desde») deja la línea por cotizar: con la tarjeta autorizada solo se
 * cobran montos ciertos (dictamen 21-12-2026). El menor paga como adulto porque el carrito no pide edades. Puro.
 */
import { addonChoices, addonsTotal, pickedAddons, type AddonTexts } from "@/trips/lib/addon-pick";
import type { DayAvailability } from "@/trips/lib/day-price";
import type { TripOption } from "@/trips/lib/pricing";
import { porGrupo } from "@/trips/lib/pricing";
import { estimateFor, isDateOpen } from "@/trips/lib/request";

export interface ViajeConPrecio {
  options: TripOption[];
  availability: DayAvailability & { slots: { time: string; capacity: number | null }[] };
  minNoticeHours: number;
  extras: unknown;
  /** REQ-11962: la nota del precio dice si es por grupo privado. */
  priceNote?: string | null;
  /** Nombres en el idioma de la ficha, en el orden de `extras` y de `options`. */
  textos?: { extras?: AddonTexts[]; opciones?: string[] };
}
export interface PedidoViaje { date: string; adults: number; children: number; optionId?: string; addonIds?: string[] }

export type PrecioViaje =
  | { ok: false; motivo: "fecha" | "cambio" }
  /** `amount` null = por cotizar. `detalle`: opción (si hay varias) y adicionales, para el nombre de la línea. */
  | { ok: true; amount: number | null; detalle: string; /** REQ-12391: moneda de la tarifa en vivo; sin ella, la de la ficha. */ currency?: string };

// REQ-11723
export function precioViaje(v: ViajeConPrecio, p: PedidoViaje, now: Date): PrecioViaje {
  if (!isDateOpen(p.date, v.availability, v.minNoticeHours, now)) return { ok: false, motivo: "fecha" };
  const i = p.optionId ? v.options.findIndex((o) => o.id === p.optionId) : 0;
  if (p.optionId && i < 0) return { ok: false, motivo: "cambio" };
  const option = v.options[i] ?? null;
  const ids = [...new Set(p.addonIds ?? [])];
  const elegidos = pickedAddons(addonChoices(v.extras, { texts: v.textos?.extras, date: p.date }).choices, ids);
  if (elegidos.length !== ids.length) return { ok: false, motivo: "cambio" }; // ya no existe o no aplica en esa fecha
  const base = estimateFor(option, { adults: p.adults + p.children, children: 0, infants: 0 }, p.date, v.availability, porGrupo(v.priceNote)); // REQ-11962
  const exacto = base !== null && elegidos.every((a) => a.price !== null && !a.from);
  const nombreOpcion = option && v.options.length > 1 ? (v.textos?.opciones?.[i] || option.name).trim() : "";
  return {
    ok: true,
    amount: exacto ? Math.round((base + addonsTotal(elegidos, p)) * 100) / 100 : null,
    detalle: [nombreOpcion && ` · ${nombreOpcion}`, ...elegidos.map((a) => ` + ${a.name}`)].join(""),
  };
}
