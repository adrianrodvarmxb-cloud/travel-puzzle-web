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

    async listRecent(limit) {
      const rows = await prisma.review.findMany({
        where: { rate: { gte: 4 }, content: { not: null } },
        orderBy: { addedAt: "desc" },
        take: limit,
      });
      return rows.map(toReview);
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

/** REQ-11241: fila cruda de D1 → TourReview (addedAt llega como texto ISO). */
export function aTourReview(r: Record<string, unknown>): TourReview {
  return {
    id: Number(r.id), tourExternalId: Number(r.tourExternalId), reviewerName: String(r.reviewerName ?? ""), language: String(r.language ?? ""),
    title: r.title == null ? null : String(r.title), content: r.content == null ? null : String(r.content), rate: Number(r.rate),
    addedAt: r.addedAt instanceof Date ? r.addedAt : new Date(String(r.addedAt)),
  };
}

export function createHighlightRepo(prisma: PrismaClient): HighlightRepo {
  const select = { id: true, tourExternalId: true, reviewerName: true, language: true, title: true, content: true, rate: true, addedAt: true } as const;
  // REQ-11127: igualdad (la nota máxima es 5) para que el índice (rate, addedAt) dé el orden sin leer toda la tabla.
  const where = { rate: 5, content: { not: null } };
  return {
    // REQ-11241: con «rate = 5» SQLite elegía Review_rate_addedAt_idx y recorría TODAS las reseñas de 5 ★ (~120 mil filas
    // por consulta) cuando los tours tenían pocas reseñas. «+rate» quita ese índice para el filtro y SQLite usa
    // (tourExternalId, addedAt): lee solo las reseñas de esos tours (medido en producción: 120,063 → 33 filas).
    async listFiveStarForTours(ids) {
      const lista = ids.filter((n) => Number.isInteger(n)).slice(0, 50);
      if (!lista.length) return [];
      const marcas = lista.map(() => "?").join(", ");
      const filas = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
        `SELECT "id", "tourExternalId", "reviewerName", "language", "title", "content", "rate", "addedAt" FROM "Review"
         WHERE +"rate" = 5 AND "content" IS NOT NULL AND "tourExternalId" IN (${marcas}) ORDER BY "addedAt" DESC LIMIT 500`, ...lista);
      return filas.map(aTourReview);
    },
    async listRecentFiveStar(limit) {
      return prisma.review.findMany({ where, orderBy: { addedAt: "desc" }, take: limit, select });
    },
  };
}
