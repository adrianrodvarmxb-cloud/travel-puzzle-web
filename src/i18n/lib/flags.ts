import { valorEncendido } from "../../traducciones/lib/modo";
// REQ-650: URL por idioma tras LOCALE_URLS_ENABLED; cualquier valor distinto de "true" = como hoy (cookie). Puro.
// REQ-11427 REQ-11529: la bandera admite lista («true,traducir-viajes»): la palabra "true" es la que enciende las URL por idioma;
// las demás palabras son el interruptor del cron de traducciones (src/traducciones/lib/modo.ts).
export function localeUrlsEnabled(env: Record<string, string | undefined>): boolean {
  return valorEncendido(env.LOCALE_URLS_ENABLED);
}
