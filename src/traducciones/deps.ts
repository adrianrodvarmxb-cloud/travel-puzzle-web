/**
 * REQ-11427 / REQ-11033 / REQ-11529: dependencias reales del cron de traducciones (D1 por Prisma y por el binding, Workers AI con
 * el binding AI y el mismo modelo del botón «Traducir» del gestor). Solo arma; la lógica vive en cron.ts y lib/.
 */
import { getPrisma, getD1 } from "@/lib/prisma";
import { translationDeps } from "@/trips/deps";
import { toTrip } from "@/trips/repository";
import { sourceStrings, type Translations } from "@/trips/lib/translation";
import { traduccionesModo } from "./lib/modo";
import { cached, cacheKey } from "@/cache/edge";
import { LOTE_SIN_INGLES } from "./lib/plan";
import { SQL_COLUMNA_HUELLA, SQL_CONTAR_TOURS, SQL_GUARDAR, SQL_IDS_FALTANTES, SQL_IDS_SIN_INGLES, SQL_PAGINA_TOURS, SQL_TOURS_DE_LISTA, tourDeFila } from "./lib/tangol";
import type { CronTraduccionesDeps } from "./cron";
import { practicaDeFila, SQL_GUARDAR_PRACTICA, SQL_PRACTICA_PENDIENTES, SQL_TABLA_PRACTICA } from "./lib/practica"; // REQ-11704
import type { TargetLang } from "@/trips/lib/translation";

type D1 = { prepare(sql: string): { bind(...v: unknown[]): { all(): Promise<{ results: Record<string, unknown>[] }>; run(): Promise<unknown> } } };

const HORA = { ttlSec: 3600, staleSec: 0 };

// REQ-11427 / REQ-11033 / REQ-11529
export async function traduccionesDeps(env: Record<string, string | undefined>, now: Date): Promise<CronTraduccionesDeps> {
  const prisma = getPrisma({ todosLosProveedores: true });
  const db = getD1() as unknown as D1;
  const tdeps = await translationDeps();
  const todas = async (sql: string, ...v: unknown[]) => (await db.prepare(sql).bind(...v).all()).results ?? [];
  // REQ-11454: lista por hora (en KV) y, en cada corrida, lectura por llave de los que siguen pendientes.
  const deLista = async (sql: string, soloIngles: 0 | 1, limit: number) => {
    const ids = await cached(cacheKey("traduccionesPendientes", { v: 1, soloIngles }), HORA,
      async () => (await todas(sql, LOTE_SIN_INGLES)).map((r) => String(r.id)));
    return ids.length ? (await todas(SQL_TOURS_DE_LISTA, JSON.stringify(ids), soloIngles)).slice(0, limit).map(tourDeFila) : [];
  };
  return {
    now,
    modo: traduccionesModo(env),
    reloj: () => Date.now(),
    ai: tdeps.ai,
    viajes: {
      // REQ-11454: solo reparte las páginas entre corridas; con una hora de atraso alcanza (279 filas × 480 corridas al día).
      contar: () => cached(cacheKey("viajesPublicados", { v: 1 }), HORA, () => prisma.trip.count({ where: { status: "published" } })),
      async pagina(offset, limit) {
        const rows = await prisma.trip.findMany({ where: { status: "published" }, orderBy: { id: "asc" }, skip: offset, take: limit });
        return rows.map((r) => ({ id: r.id, source: sourceStrings(toTrip(r)), translations: (r.translations ?? {}) as Translations }));
      },
      load: tdeps.load,
      save: tdeps.save,
    },
    tours: {
      columnaHuella: async () => Number((await todas(SQL_COLUMNA_HUELLA))[0]?.n ?? 0) > 0,
      faltantes: (limit) => deLista(SQL_IDS_FALTANTES, 0, limit),
      sinIngles: (limit) => deLista(SQL_IDS_SIN_INGLES, 1, limit), // REQ-11694
      contar: async () => Number((await todas(SQL_CONTAR_TOURS))[0]?.n ?? 0),
      pagina: async (offset, limit) => (await todas(SQL_PAGINA_TOURS, limit, offset)).map(tourDeFila),
      // REQ-11704: piezas prácticas (tabla de su migración; sin ella, el cron no las toca).
      practica: {
        tablaExiste: () => cached(cacheKey("tablaPractica", { v: 1 }), HORA, async () => Number((await todas(SQL_TABLA_PRACTICA))[0]?.n ?? 0) > 0), // REQ-11454
        pendientes: async (limit) => (await todas(SQL_PRACTICA_PENDIENTES, limit)).map((r) => ({
          tourId: String(r.tourId), language: String(r.language) as TargetLang,
          es: practicaDeFila(r) ?? { includes: [], excludes: [], meetingPoint: null, providerNotes: null },
        })),
        async guardar(g) {
          if ((g.language as string) === "es") throw new Error("el español no se escribe desde el cron de traducciones");
          await db.prepare(SQL_GUARDAR_PRACTICA).bind(g.tourId, g.language, JSON.stringify(g.practica.includes), JSON.stringify(g.practica.excludes),
            g.practica.meetingPoint, g.practica.providerNotes, g.srcHash, new Date().toISOString()).run();
        },
      },
      async guardar(g) {
        if ((g.language as string) === "es") throw new Error("el español no se escribe desde el cron de traducciones");
        await db.prepare(SQL_GUARDAR).bind(crypto.randomUUID(), g.tourId, g.language, g.fila.title, g.fila.brief, g.fila.description, g.url, g.srcHash).run();
      },
    },
  };
}
