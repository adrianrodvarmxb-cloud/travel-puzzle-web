/**
 * REQ-11519: dependencias reales del cron de descriptions propias (D1 por el binding y Workers AI con el mismo modelo
 * del cron de traducciones). Solo arma; la lógica vive en descripciones-cron.ts y lib/descripcion-propia.ts.
 */
import { getD1 } from "@/lib/prisma";
import { translationDeps } from "@/trips/deps";
import { descripcionesEncendidas, SQL_FUENTE, SQL_GUARDAR, SQL_PENDIENTES, SQL_RESENAS, SQL_TABLA_EXISTE, type ResenaFuente } from "./lib/descripcion-propia";
import type { CronDescripcionesDeps } from "./descripciones-cron";

type D1 = { prepare(sql: string): { bind(...v: unknown[]): { all(): Promise<{ results: Record<string, unknown>[] }>; run(): Promise<unknown> } } };

export { descripcionesEncendidas };

// REQ-11519
export async function descripcionesDeps(env: Record<string, string | undefined>): Promise<CronDescripcionesDeps> {
  const db = getD1() as unknown as D1;
  const todas = async (sql: string, ...v: unknown[]) => (await db.prepare(sql).bind(...v).all()).results ?? [];
  const tdeps = await translationDeps();
  return {
    encendido: descripcionesEncendidas(env),
    reloj: () => Date.now(),
    ahora: () => new Date().toISOString(),
    tablaExiste: async () => Number((await todas(SQL_TABLA_EXISTE))[0]?.n ?? 0) > 0,
    pendientes: async (limit) => (await todas(SQL_PENDIENTES, limit)).map((r) => String(r.id)),
    fuente: async (id) => (await todas(SQL_FUENTE, id))[0] ?? null,
    resenas: async (ext) => (await todas(SQL_RESENAS, ext)).map((r) => ({ rate: Number(r.rate), title: (r.title as string | null) ?? null, content: (r.content as string | null) ?? null }) satisfies ResenaFuente),
    ai: tdeps.ai,
    async guardar(tourId, lang, text, srcHash, updatedAt) {
      await db.prepare(SQL_GUARDAR).bind(tourId, lang, text, srcHash, updatedAt).run();
    },
  };
}
