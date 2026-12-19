/**
 * REQ-11674 (PO, 19-12-2026, tarjeta «Sí, quitar Tootbus…»): «Completa tu viaje» solo complementa. En la ficha de un
 * servicio no se sugiere el mismo servicio de OTRO proveedor (p. ej. en el bus hop-on hop-off de Big Bus París, el
 * Tootbus de Extime). Regla de dominio para todos los proveedores (REQ-10709), no caso de Big Bus. Pura.
 */

/** Subtipos que se consideran «el mismo servicio». Hoy: bus turístico hop-on hop-off (todo el transporte publicado). */
const HOP_ON = /hop[\s-]?on/i;

/** ¿Es un hop-on hop-off? Se mira en los textos en español del proveedor (título y resumen), que no se traducen. */
// REQ-11674
export function esHopOn(textos: ReadonlyArray<string | null | undefined>): boolean {
  return textos.some((t) => !!t && HOP_ON.test(t));
}

/** Quién vende: `agencyId` del viaje (sin agencia = propio) o el `providerId` del tour. */
export const claveProveedor = (id: string | null | undefined): string => (id ?? "").trim().toLowerCase() || "propios";

export interface OrigenEquivalente { proveedor: string | null; hopOn: boolean }

/** Quita las tarjetas del mismo subtipo que la ficha y de otro proveedor; lo demás (traslados, otros transportes) sigue. */
// REQ-11674
export function sinEquivalentes<T extends { agencyId?: string | null; hopOn?: boolean }>(cards: readonly T[], origen: OrigenEquivalente | null | undefined): T[] {
  if (!origen?.hopOn) return [...cards];
  const mio = claveProveedor(origen.proveedor);
  return cards.filter((c) => !(c.hopOn && claveProveedor(c.agencyId) !== mio));
}
