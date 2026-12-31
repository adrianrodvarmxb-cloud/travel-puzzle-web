/**
 * REQ-11032 (hallazgo SEO 17-12-2026): datos de la fila del tour que usa la description de la ficha (resumen, punto de
 * encuentro y proveedor). Lee la misma caché que la ficha (`fetchTourById`, POLICY.tourDetail): no suma lecturas a D1.
 * Si falla, null y la description sale como antes (regla 7).
 */
import { fetchTourById } from '@/actions/tours';
import { transformDBTourToUITour } from '@/lib/db/tour-transformer';
import { cleanMeetingPoint } from '@/tours/lib/meeting-text';
import type { TourWithRelations } from '@/lib/db/repositories/tour-repository';
import type { TourDetailFacts } from '@/destinations/lib/page-model';

export interface MetaDetailDeps { fetchTour: (id: string, lang: string) => Promise<unknown> }
const defaultDeps: MetaDetailDeps = { fetchTour: fetchTourById };

// REQ-11032
export async function metaDetailFor(tourId: string, lang: string, deps: MetaDetailDeps = defaultDeps): Promise<TourDetailFacts | null> {
  try {
    const row = await deps.fetchTour(tourId, lang);
    if (!row) return null;
    // Mismo arreglo que la ficha (REQ-10783): el punto de encuentro de Tangol llega en HTML.
    const clean = { ...(row as object), meetingPoint: cleanMeetingPoint((row as { meetingPoint?: { title?: string | null } | null }).meetingPoint) };
    const ui = transformDBTourToUITour(clean as unknown as TourWithRelations, lang);
    const providerId = (row as { providerId?: string | null }).providerId ?? null;
    return { providerId, ...(ui.price > 0 && ui.currency ? { price: { amount: ui.price, currency: ui.currency } } : {}) /* REQ-12484 */, brief: ui.brief ?? null, meetingPoint: ui.meetingPoint?.title ? { title: ui.meetingPoint.title } : null };
  } catch (e) {
    console.error('[ficha] description sin destacado:', (e as Error).message);
    return null;
  }
}
