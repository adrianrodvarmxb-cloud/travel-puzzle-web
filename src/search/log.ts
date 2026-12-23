/**
 * REQ-340…342: registra búsquedas y clics agregados por día (I/O). Tras SEARCH_LOG_ENABLED (apagado por defecto).
 * Recibe la base y el reloj por parámetro (DIP). Nunca tumba la página: si la tabla no existe (migración sin
 * aplicar) o D1 falla, se registra una línea en los logs del Worker y se sigue.
 */
import { PURGE_SQL, logStatement, purgeBefore, type LogEvent } from "./lib/search-log";

/** Interruptor SEARCH_LOG_ENABLED (apagado por defecto). */
export const isSearchLog = (v: string | undefined) => v === "true";

export interface LogDb { prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown> } } }
export interface LogDeps { db: () => LogDb; now: () => number; enabled: boolean }

/** true si se escribió; false si se descartó, está apagado o falló. */
// REQ-340 REQ-342
export async function recordSearchEvent(deps: LogDeps, event: LogEvent): Promise<boolean> {
  if (!deps.enabled) return false;
  const st = logStatement(event, deps.now());
  if (!st) return false;
  try {
    await deps.db().prepare(st.sql).bind(...st.params).run();
    return true;
  } catch (error) {
    console.error("[busqueda-log] no se registró:", (error as Error).message);
    return false;
  }
}

/** REQ-1311: borra lo que ya pasó los 400 días de retención. La llama el cron de cada hora; nunca lo tumba. */
export async function purgeSearchLog(db: () => LogDb, now: number): Promise<boolean> {
  try {
    await db().prepare(PURGE_SQL).bind(purgeBefore(now)).run();
    return true;
  } catch (error) {
    console.error("[busqueda-log] no se purgó:", (error as Error).message);
    return false;
  }
}
