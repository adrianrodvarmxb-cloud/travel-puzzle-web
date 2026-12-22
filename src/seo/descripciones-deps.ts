/**
 * REQ-11519: dependencias reales del cron de descriptions propias (D1 por el binding y Workers AI con el mismo modelo
 * del cron de traducciones). Solo arma; la lógica vive en descripciones-cron.ts y lib/descripcion-propia.ts.
 */
import { getD1 } from "@/lib/prisma";
import { translationDeps } from "@/trips/deps";
import { cached, cacheKey } from "@/cache/edge";
import { descripcionesEncendidas, LOTE_PENDIENTES, siguientesPendientes, SQL_FUENTE, SQL_GUARDAR, SQL_HECHAS, SQL_PENDIENTES, SQL_RESENAS, SQL_TABLA_EXISTE, type ResenaFuente } from "./lib/descripcion-propia";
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
    // REQ-11454: la tabla existe desde la 0050; se confirma una vez al día, no en cada corrida (198 filas × 725).
    tablaExiste: () => cached(cacheKey("tablaDescripciones", { v: 1 }), { ttlSec: 86400, staleSec: 0 }, async () => Number((await todas(SQL_TABLA_EXISTE))[0]?.n ?? 0) > 0),
    // REQ-11454: lote cada 3 horas (caché del centro de datos) y, en cada corrida, descarte por llave de los ya hechos.
    async pendientes(limit) {
      const lista = await cached(cacheKey("descripcionesPendientes", { v: 2 }), { ttlSec: 3 * 3600, staleSec: 0 },
        async () => (await todas(SQL_PENDIENTES, LOTE_PENDIENTES)).map((r) => String(r.id)));
      if (!lista.length) return [];
      const hechas = new Set((await todas(SQL_HECHAS, JSON.stringify(lista))).map((r) => String(r.id)));
      return siguientesPendientes(lista, hechas, limit);
    },
    fuente: async (id) => (await todas(SQL_FUENTE, id))[0] ?? null,
    resenas: async (ext) => (await todas(SQL_RESENAS, ext)).map((r) => ({ rate: Number(r.rate), title: (r.title as string | null) ?? null, content: (r.content as string | null) ?? null }) satisfies ResenaFuente),
    ai: tdeps.ai,
    async guardar(tourId, lang, text, srcHash, updatedAt) {
      await db.prepare(SQL_GUARDAR).bind(tourId, lang, text, srcHash, updatedAt).run();
    },
  };
}
