/**
 * REQ-11166 · Menores según la regla de cada proveedor (definición del PO del 10-12-2026, REQ-10646), como Viator,
 * GetYourGuide y Civitatis. Puro.
 * - La regla del proveedor es su tarifa de niño (y de infante) con su rango de edad. Si la opción trae precio de
 *   niño, se usan ese precio y ese rango; si no lo trae, NO hay regla: el menor paga como adulto y no se dice ninguna
 *   edad (el 3–11 que pone el esquema por omisión no es del proveedor y no se muestra).
 * - Infantes: con precio de infante, ese precio; sin él, como adulto (misma regla).
 * El texto del consentimiento del tutor espera al abogado (REQ-10646).
 */

export interface MinorOption { child: number | null; infant: number | null; childAgeMin?: number; childAgeMax?: number }

/** ¿El proveedor definió tarifa de niño para esta opción? */
// REQ-11166
export const hasChildRule = (o: Pick<MinorOption, "child">): boolean => typeof o.child === "number";

/** Rango de edad de niño del proveedor, o null si no hay regla (no se inventa). */
// REQ-11166
export function childRange(o: MinorOption): { childFrom: number; childTo: number } | null {
  if (!hasChildRule(o) || typeof o.childAgeMin !== "number" || typeof o.childAgeMax !== "number") return null;
  return { childFrom: o.childAgeMin, childTo: o.childAgeMax };
}

/** Precio unitario de niño e infante: el del proveedor o, sin regla, el de adulto (`adultUnit`, ya con temporada). */
// REQ-11166
export function minorUnits(o: Pick<MinorOption, "child" | "infant">, adultUnit: number): { child: number; infant: number } {
  return { child: o.child ?? adultUnit, infant: o.infant ?? adultUnit };
}
