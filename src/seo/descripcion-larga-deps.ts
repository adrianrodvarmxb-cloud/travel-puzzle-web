/**
 * REQ-11702: dependencias reales del cron de descripciones largas (D1 por el binding y Workers AI con el mismo modelo
 * del cron de traducciones). Solo arma; la lógica vive en descripcion-larga-cron.ts y lib/descripcion-larga.ts.
 */
import { getD1 } from "@/lib/prisma";
import { translationDeps } from "@/trips/deps";
import { cached, cacheKey } from "@/cache/edge";
import { siguientesPendientes, SQL_FUENTE, type ResenaFuente } from "./lib/descripcion-propia";
import { largasEncendidas, LOTE_PENDIENTES_LARGA, SQL_GUARDAR_LARGA, SQL_HECHAS_LARGA, SQL_PENDIENTES_LARGA, SQL_RESENAS_LARGA, SQL_TABLA_LARGA_EXISTE } from "./lib/descripcion-larga";
import type { CronLargasDeps } from "./descripcion-larga-cron";

type D1 = { prepare(sql: string): { bind(...v: unknown[]): { all(): Promise<{ results: Record<string, unknown>[] }>; run(): Promise<unknown> } } };

export { largasEncendidas };

// REQ-11702
export async function largasDeps(env: Record<string, string | undefined>): Promise<CronLargasDeps> {
  const db = getD1() as unknown as D1;
  const todas = async (sql: string, ...v: unknown[]) => (await db.prepare(sql).bind(...v).all()).results ?? [];
  const tdeps = await translationDeps();
  return {
    encendido: largasEncendidas(env),
    reloj: () => Date.now(),
    ahora: () => new Date().toISOString(),
    tablaExiste: async () => Number((await todas(SQL_TABLA_LARGA_EXISTE))[0]?.n ?? 0) > 0,
    // Mismo patrón que REQ-11454: lote por hora en caché y descarte por llave de los ya hechos en cada corrida.
    async pendientes(limit) {
      const lista = await cached(cacheKey("descripcionesLargasPendientes", { v: 1 }), { ttlSec: 3600, staleSec: 0 },
        async () => (await todas(SQL_PENDIENTES_LARGA, LOTE_PENDIENTES_LARGA)).map((r) => String(r.id)));
      if (!lista.length) return [];
      const hechas = new Set((await todas(SQL_HECHAS_LARGA(lista.length), ...lista)).map((r) => String(r.id)));
      return siguientesPendientes(lista, hechas, limit);
    },
    fuente: async (id) => (await todas(SQL_FUENTE, id))[0] ?? null,
    resenas: async (ext) => (await todas(SQL_RESENAS_LARGA, ext)).map((r) => ({ rate: Number(r.rate), title: (r.title as string | null) ?? null, content: (r.content as string | null) ?? null }) satisfies ResenaFuente),
    ai: tdeps.ai,
    async guardar(tourId, lang, text, srcHash, updatedAt) {
      await db.prepare(SQL_GUARDAR_LARGA).bind(tourId, lang, text, srcHash, updatedAt).run();
    },
  };
}
