/**
 * REQ-11427 REQ-11529: qué hace cada corrida del cron de traducciones. Puro: cuándo corre, qué página de viajes o tours revisa
 * (la página sale del reloj, sin guardar estado), en qué orden van viajes y tours y qué viajes tienen textos pendientes.
 *
 * Límites del Worker: el cron comparte la invocación de cada minuto con sync-tours (30 s de CPU por omisión; 15 min de
 * reloj). Esperar a la IA no cuenta como CPU, pero cada corrida se acota a MAX_LLAMADAS_IA llamadas y PLAZO_MS de reloj.
 */
import { planTranslation, TARGET_LANGS, type TargetLang, type Translations } from "@/trips/lib/translation";

export const CADA_MINUTOS = 3;
export const MAX_LLAMADAS_IA = 3;
export const PLAZO_MS = 90_000;
export const PAGINA_VIAJES = 20;
export const PAGINA_TOURS = 40;
/** REQ-11733: si la página de viajes ya está traducida, la misma corrida revisa las siguientes, hasta este tope. */
export const PAGINAS_VIAJES_POR_CORRIDA = 4;
/**
 * REQ-11694 (revisión en producción, 20-12-2026): tours sin inglés que se leen por corrida. De ellos se toma una ventana de
 * VENTANA_SIN_INGLES que avanza con el reloj, para que un tour que la IA nunca termina no gaste siempre las llamadas.
 */
export const LOTE_SIN_INGLES = 60;
export const VENTANA_SIN_INGLES = 5;

/** Minutos 1, 4, 7… (nunca en punto, donde ya corren proveedores e indexnow). */
// REQ-11427 REQ-11529
export function tocaCorrer(now: Date): boolean {
  return now.getUTCMinutes() % CADA_MINUTOS === 1;
}

/** Número de corrida, estable dentro de la misma ventana de 3 minutos. */
// REQ-11427 REQ-11529
export function corridaN(now: Date): number {
  return Math.floor(now.getTime() / 60_000 / CADA_MINUTOS);
}

/** Turno de cada lado: viajes y tours se alternan por corrida, así que la página avanza cada 2 corridas (con n, un total par de páginas dejaba la mitad sin turno). */
// REQ-11733
export function turnoN(n: number): number {
  return Math.floor(n / 2);
}

/** Desplazamiento de la página que toca revisar; da la vuelta al llegar al final. */
// REQ-11427 REQ-11529
export function offsetPorReloj(n: number, total: number, size: number): number {
  if (total <= 0 || size <= 0) return 0;
  const paginas = Math.ceil(total / size);
  return (Math.abs(n) % paginas) * size;
}

export type Lado = "viajes" | "tours";

/** Corridas pares empiezan por viajes y nones por tours; si a uno no le queda trabajo, sigue el otro. */
// REQ-11427 REQ-11529
export function ordenDeLados(n: number, modo: { viajes: boolean; tours: boolean }): Lado[] {
  const orden: Lado[] = n % 2 === 0 ? ["viajes", "tours"] : ["tours", "viajes"];
  return orden.filter((l) => modo[l]);
}

export interface ViajeFuente { id: string; source: Record<string, string>; translations: Translations }

/** Viajes con textos que faltan o cuyo español cambió, por idioma (lo editado a mano nunca cuenta como pendiente). */
// REQ-11427 REQ-11529
export function elegirViajes(rows: readonly ViajeFuente[]): { id: string; langs: TargetLang[] }[] {
  return rows
    .map((r) => ({ id: r.id, langs: TARGET_LANGS.filter((l) => planTranslation(r.source, r.translations[l]).todo.length > 0) }))
    .filter((r) => r.langs.length > 0);
}

/** REQ-11694: la ventana de la corrida n dentro de la lista (página que avanza con el reloj). */
// REQ-11694
export function ventanaPorReloj<T>(lista: readonly T[], n: number, size: number): T[] {
  return lista.slice(offsetPorReloj(n, lista.length, size), offsetPorReloj(n, lista.length, size) + size);
}
