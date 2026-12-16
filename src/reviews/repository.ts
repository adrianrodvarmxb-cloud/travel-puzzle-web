import type { PrismaClient } from "@prisma/client";
import type { ReviewRepo } from "./service";
import { upsertRows, runBatch, type D1Like } from "@/lib/d1/batch";
import type { TourReview } from "./lib/highlights";
import { chunk } from "./lib/chunk";

const REVIEW_COLUMNS = ["id", "tourExternalId", "reviewerName", "language", "title", "content", "rate", "addedAt", "fetchedAt"];

/** Implementación de ReviewRepo sobre D1 (lecturas con Prisma; escrituras en un solo batch). */
export function createReviewRepo(prisma: PrismaClient, db: D1Like): ReviewRepo {
  const toReview = (r: { id: number; reviewerName: string; language: string; title: string | null; content: string | null; rate: number; addedAt: Date }) => ({
    id: r.id, reviewerName: r.reviewerName, language: r.language, title: r.title, content: r.content, rate: r.rate, addedAt: r.addedAt,
  });

  return {
    async getCache(tourExternalId) {
      const row = await prisma.reviewCache.findUnique({ where: { tourExternalId } });
      return row && { fetchedAt: row.fetchedAt, totalObjects: row.totalObjects };
    },

    async listByTour(tourExternalId) {
      const rows = await prisma.review.findMany({ where: { tourExternalId }, orderBy: { addedAt: "desc" }, take: 100 });
      return rows.map(toReview);
    },

    // REQ-11451: con `rate >= 4` (rango) el índice (rate, addedAt) no daba el orden y D1 leía todas las reseñas de 4 y
    // 5 ★ (~120 mil filas por ejecución). Se piden por igualdad (5 ★ y 4 ★, cada una cortada por el tope en el índice)
    // más el tramo raro entre 4 y 5, y se juntan aquí por fecha: el mismo resultado que antes.
    async listRecent(limit) {
      const content = { not: null };
      const orderBy = [{ addedAt: "desc" as const }, { id: "desc" as const }];
      const partes = await Promise.all([
        prisma.review.findMany({ where: { rate: 5, content }, orderBy, take: limit }),
        prisma.review.findMany({ where: { rate: 4, content }, orderBy, take: limit }),
        prisma.review.findMany({ where: { rate: { gt: 4, lt: 5 }, content }, orderBy, take: limit }),
        prisma.review.findMany({ where: { rate: { gt: 5 }, content }, orderBy, take: limit }),
      ]);
      return partes
        .flat()
        .sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime() || b.id - a.id)
        .slice(0, limit)
        .map(toReview);
    },

    async listStaleTours(limit, staleBefore) {
      // Candidatos: los tours activos con más reseñas; se descartan los que tienen caché vigente.
      const tours = await prisma.tour.findMany({
        // REQ-10578: la caché de reseñas es de FREETOUR; no se piden reseñas con el número de otro proveedor.
        where: { isActive: true, reviewsNumber: { gt: 0 }, providerId: "freetour" },
        orderBy: { reviewsNumber: "desc" },
        select: { externalId: true },
        take: 300,
      });
      const ids = tours.map((t) => t.externalId);
      // INC-003/REQ-034: D1 acepta máx. 100 parámetros por consulta; antes iban 300 y el cron fallaba cada minuto.
      const fresh: { tourExternalId: number }[] = [];
      for (const part of chunk(ids, 90)) {
        fresh.push(...(await prisma.reviewCache.findMany({
          where: { tourExternalId: { in: part }, fetchedAt: { gte: staleBefore } },
          select: { tourExternalId: true },
        })));
      }
      const freshIds = new Set(fresh.map((c) => c.tourExternalId));
      return ids.filter((id) => !freshIds.has(id)).slice(0, limit);
    },

    async saveTourReviews(tourExternalId, reviews, totalObjects, fetchedAt) {
      const rows = reviews.map((r) => [r.id, tourExternalId, r.reviewerName, r.language, r.title, r.content, r.rate, r.addedAt, fetchedAt]);
      await runBatch(db, [
        ...upsertRows("Review", REVIEW_COLUMNS, rows, ["id"], REVIEW_COLUMNS.slice(1)),
        ...upsertRows("ReviewCache", ["tourExternalId", "totalObjects", "fetchedAt"], [[tourExternalId, totalObjects, fetchedAt]], ["tourExternalId"], ["totalObjects", "fetchedAt"]),
      ]);
    },
  };
}

/** Lecturas para la prueba social (frases destacadas y reseñas del inicio). Solo lee lo ya guardado. */
export interface HighlightRepo {
  /** Reseñas de 5 ★ con texto de los tours indicados. */
  listFiveStarForTours(tourExternalIds: number[]): Promise<TourReview[]>;
  /** Reseñas de 5 ★ con texto más recientes de cualquier tour. */
  listRecentFiveStar(limit: number): Promise<TourReview[]>;
}

/** Reseñas de 5 ★ que devuelve `listFiveStarForTours` (las más recientes de esos tours). */
export const FIVE_STAR_FOR_TOURS_LIMIT = 500;
/** REQ-11394: tope de filas que se piden a D1 para esos tours (≈100 por tour en caché × 50 tours, con holgura). */
export const FIVE_STAR_FOR_TOURS_SAFETY_CAP = 10_000;

export function createHighlightRepo(prisma: PrismaClient): HighlightRepo {
  const select = { id: true, tourExternalId: true, reviewerName: true, language: true, title: true, content: true, rate: true, addedAt: true } as const;
  // REQ-11127: igualdad (la nota máxima es 5) para que el índice (rate, addedAt) dé el orden sin leer toda la tabla.
  const where = { rate: 5, content: { not: null } };
  return {
    // REQ-11394: con `orderBy: { addedAt: "desc" }` y `take` SQLite prefería (rate, addedAt), que ya da el orden, y
    // recorría TODAS las reseñas de 5 ★ hasta juntar 500 de estos tours (78–120 mil filas por ejecución). Ordenadas por
    // (tourExternalId, addedAt) las entrega el índice (tourExternalId, rate, addedAt) de la migración 0043 sin B-tree
    // temporal, leyendo solo las de 5 ★ de estos tours; el orden por fecha y el tope de 500 se aplican aquí, igual que antes
    // (empates por id descendente, como los daba el índice). Sin la 0043 aplicada lee lo mismo que antes.
    async listFiveStarForTours(ids) {
      if (!ids.length) return [];
      const rows = await prisma.review.findMany({
        where: { ...where, tourExternalId: { in: ids.slice(0, 50) } },
        orderBy: [{ tourExternalId: "desc" }, { addedAt: "desc" }],
        take: FIVE_STAR_FOR_TOURS_SAFETY_CAP,
        select,
      });
      return rows
        .sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime() || b.id - a.id)
        .slice(0, FIVE_STAR_FOR_TOURS_LIMIT);
    },
    async listRecentFiveStar(limit) {
      return prisma.review.findMany({ where, orderBy: { addedAt: "desc" }, take: limit, select });
    },
  };
}
