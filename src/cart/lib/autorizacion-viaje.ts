/**
 * REQ-11701 (dictamen de Consulta Legal 21-12-2026, `docs/legal/dictamen-tarjeta-mismo-viaje-2026-12-21.md`):
 * lo que autoriza el botón «Autorizar y pagar mi viaje» y la regla de qué se puede cobrar después con esa tarjeta.
 */
import type { CartItem, Money } from "./item";

export interface LineaAutorizada { itemId: string; opera: string; providerId: string; fecha: string; montoMxn: number; politica: string }
export interface AutorizacionViaje { lineas: LineaAutorizada[]; totalMxn: number }

const centavos = (n: number) => Math.round(n * 100) / 100;

/** Condición 1: cada pieza con quién opera, monto en MXN y política, y el total máximo. */
// REQ-11701
export function autorizacionViaje(piezas: readonly CartItem[], aMxn: (m: Money) => number): AutorizacionViaje {
  const lineas: LineaAutorizada[] = [];
  for (const p of piezas) {
    const montoMxn = centavos(aMxn(p.price));
    if (!Number.isFinite(montoMxn) || montoMxn <= 0) continue; // sin monto cierto no se autoriza
    lineas.push({ itemId: p.id, opera: p.chargedBy, providerId: p.providerId, fecha: p.date, montoMxn, politica: p.cancellationPolicy.text });
  }
  return { lineas, totalMxn: centavos(lineas.reduce((s, l) => s + l.montoMxn, 0)) };
}

/** Condición 2: solo piezas de la lista, una vez cada una, por ese monto o menos, misma fecha y mismo prestador. */
// REQ-11701
export function puedeCobrarPieza(
  a: AutorizacionViaje,
  cargo: { itemId: string; montoMxn: number; fecha: string; providerId: string },
  yaCobradas: readonly string[],
): boolean {
  const l = a.lineas.find((x) => x.itemId === cargo.itemId);
  return !!l && !yaCobradas.includes(l.itemId) && cargo.montoMxn > 0 && cargo.montoMxn <= l.montoMxn && cargo.fecha === l.fecha && cargo.providerId === l.providerId;
}
