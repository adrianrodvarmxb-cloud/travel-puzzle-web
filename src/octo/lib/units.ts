// Sin zod: lo importa el comprador del navegador (BigBusBuyBox). REQ-11739.
import type { PlanOption } from "./catalog";

/** Conteo de adultos y niños para la solicitud (TripRequest). */
export function paxCounts(option: PlanOption, units: { id: string; quantity: number }[]) {
  let adults = 0;
  let children = 0;
  let infants = 0;
  for (const u of units) {
    const t = option.units.find((x) => x.id === u.id)?.type ?? "ADULT";
    if (t === "CHILD" || t === "YOUTH") children += u.quantity;
    else if (t === "INFANT") infants += u.quantity;
    else adults += u.quantity;
  }
  return { adults, children, infants };
}
