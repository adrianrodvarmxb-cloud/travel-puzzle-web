/**
 * REQ-11427 / REQ-11033 / REQ-11529: interruptor del cron de traducciones SIN variable nueva (el Worker está en el tope de 128
 * variables de texto). Mismo patrón de valor-lista que TAXONOMY_SYNC_ENABLED («guardar,leer»), sobre la bandera afín
 * LOCALE_URLS_ENABLED (las URL por idioma):
 *   "true"                                  = como hoy: URL por idioma encendidas y el cron de traducciones APAGADO.
 *   "true,traducir-viajes"                  = además el cron traduce los viajes publicados (Trip.translations).
 *   "true,traducir-viajes,traducir-tours"   = además crea las filas TourTranslation en/pt/de/fr/it de Tangol
 *                                             (requiere la migración 0049 aplicada; sin ella esa parte se salta sola).
 * La palabra "true" de la lista es la que enciende las URL por idioma (`valorEncendido`). Puro.
 */
export const TOKEN_VIAJES = "traducir-viajes";
export const TOKEN_TOURS = "traducir-tours";

// REQ-11427 REQ-11529
export function listaDeBandera(v: string | undefined | null): string[] {
  return (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);
}

/** Una bandera está encendida si vale "true" o si su lista trae la palabra "true". */
// REQ-11427 REQ-11529
export function valorEncendido(v: string | undefined | null): boolean {
  return v === "true" || listaDeBandera(v).includes("true");
}

// REQ-11427 / REQ-11033 / REQ-11529
export function traduccionesModo(env: { LOCALE_URLS_ENABLED?: string }): { viajes: boolean; tours: boolean } {
  const l = listaDeBandera(env.LOCALE_URLS_ENABLED);
  return { viajes: l.includes(TOKEN_VIAJES), tours: l.includes(TOKEN_TOURS) };
}
