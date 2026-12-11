/**
 * REQ-11186: reglas de carrito POR PROVEEDOR. Puro.
 * Un proveedor puede pedir que sus productos no se combinen con los de otros en el mismo carrito
 * (p. ej. Extime, cláusula 1.7 del acuerdo v5: sin combinar sus productos con vuelos ni con terceros sin
 * autorización escrita). No es una bandera global: los demás proveedores siguen combinándose entre sí,
 * y las piezas del mismo proveedor no combinable sí pueden ir juntas.
 * La llave es el id del directorio (`Proveedor.id`); `agencyIds` liga los viajes de carga manual (`Trip.agencyId`).
 */

export interface ReglaCarritoProveedor {
  /** Id del proveedor en el directorio (tabla "Proveedor"). */
  proveedor: string;
  /** `Agency.id` de sus viajes de carga manual (el `Proveedor.agencyId` de la base). */
  agencyIds: readonly string[];
  combinable: boolean;
  /** De dónde sale la regla (acuerdo y cláusula). */
  fuente: string;
}

// REQ-11186
export const REGLAS_CARRITO: readonly ReglaCarritoProveedor[] = [
  { proveedor: "extime-travel", agencyIds: ["ag-ext"], combinable: false, fuente: "Acuerdo Extime v5, cláusula 1.7" },
];

/** Lo que ve el viajero cuando intenta mezclar. Sin nombrar al proveedor ni la cláusula. */
export const AVISO_NO_COMBINABLE =
  "Esta experiencia se reserva por separado: su operador no permite combinarla con otros servicios en el mismo viaje. Termina y paga esta reserva, y luego arma lo demás aparte.";

function regla(id: string, reglas: readonly ReglaCarritoProveedor[]): ReglaCarritoProveedor | null {
  const k = id.trim();
  return reglas.find((r) => r.proveedor === k || r.agencyIds.includes(k)) ?? null;
}

/** Id del directorio de un proveedor o agencia; si no tiene regla, el mismo valor. */
function canon(id: string, reglas: readonly ReglaCarritoProveedor[]): string {
  return regla(id, reglas)?.proveedor ?? id.trim();
}

/** REQ-11186: ¿el proveedor (id del directorio o `agencyId`) permite combinarse con otros? Sin regla, sí. */
// REQ-11186
export function esCombinable(id: string, reglas: readonly ReglaCarritoProveedor[] = REGLAS_CARRITO): boolean {
  return regla(id, reglas)?.combinable ?? true;
}

/**
 * REQ-11186: si agregar `nuevo` a un carrito con piezas de `existentes` rompe la regla de algún proveedor, el aviso;
 * si no, null. Mezclar solo está prohibido entre proveedores DISTINTOS cuando alguno de ellos no es combinable.
 */
// REQ-11186
export function motivoNoCombinable(existentes: readonly string[], nuevo: string, reglas: readonly ReglaCarritoProveedor[] = REGLAS_CARRITO): string | null {
  const n = canon(nuevo, reglas);
  const otros = new Set(existentes.map((e) => canon(e, reglas)).filter((e) => e !== n));
  if (otros.size === 0) return null;
  if (!esCombinable(n, reglas) || [...otros].some((o) => !esCombinable(o, reglas))) return AVISO_NO_COMBINABLE;
  return null;
}
