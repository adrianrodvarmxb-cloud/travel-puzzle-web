/**
 * REQ-11566 · Adri (18-12-2026 14:56 UTC, tarjeta del representante de datos): «Dejar de dirigirnos a Europa». Mostrar
 * precios en la moneda local es indicio de dirigirse a un país (RGPD art. 3.2, UK GDPR; dictamen de Consulta Legal del
 * 18-12). Para el EEE y el Reino Unido el país del visitante cuenta como desconocido: ven pesos, como un visitante de
 * México. Las páginas en fr/de/it siguen. Regreso: `DIRIGIR_A_EUROPA = true`. Puro.
 */
export const DIRIGIR_A_EUROPA = false;

/** UE (27) + Islandia, Liechtenstein y Noruega (EEE) + Reino Unido. */
export const PAISES_NO_DIRIGIDOS: ReadonlySet<string> = new Set(
  "AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK IS LI NO GB".split(" "),
);

/** REQ-11567: ¿el visitante es de un país al que no nos dirigimos? País desconocido = no (no se sabe que sea de Europa). */
export function esNoDirigido(country: string | null | undefined): boolean {
  return !DIRIGIR_A_EUROPA && PAISES_NO_DIRIGIDOS.has((country ?? "").trim().toUpperCase());
}

// REQ-11566
export function paisDirigido(country: string | null | undefined): string | null {
  const c = (country ?? "").trim().toUpperCase();
  return !c || esNoDirigido(c) ? null : c;
}
