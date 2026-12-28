import { getPrisma } from '@/lib/prisma';
import { customerReviewDeps } from './customer-deps';
import type { TripReviewDeps, TripRequestForReview } from './trip';
import type { TripReviewRow } from './lib/trip-review';

/** REQ-11405 / REQ-11406: dependencias reales (D1 + Resend) de las reseñas de viajes; reusa las de las reseñas de siempre. Solo servidor. */
export function tripReviewDeps(now = new Date()): TripReviewDeps {
  const prisma = getPrisma();
  const base = customerReviewDeps(now);
  return {
    now,
    secret: base.secret,
    siteUrl: base.siteUrl,
    findRequest: (ref) => prisma.tripRequest.findUnique({
      where: { ref },
      select: { ref: true, tripId: true, tripTitle: true, status: true, date: true, endDate: true, firstName: true, lastName: true, email: true, phone: true, language: true },
    }) as Promise<TripRequestForReview | null>,
    findReviewByRef: base.findReviewByRef,
    saveReview: base.saveReview,
    notify: base.notify,
    permitirAviso: base.permitirAviso,
    listRefsForTrip: async (tripId) => (await prisma.tripRequest.findMany({ where: { tripId, status: { in: ['paid', 'confirmed'] } }, select: { ref: true }, take: 500 })).map((r) => r.ref),
    listPublishedByRefs: (refs) => prisma.customerReview.findMany({
      where: { refNumber: { in: refs }, status: 'published', consent: true },
      select: { id: true, status: true, consent: true, rate: true, content: true, displayName: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }) as Promise<TripReviewRow[]>,
  };
}
