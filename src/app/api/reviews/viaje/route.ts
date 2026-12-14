import { NextRequest, NextResponse } from 'next/server';
import { tripReviewInputSchema } from '@/reviews/schemas/customer-review';
import { submitTripReview } from '@/reviews/trip';
import { tripReviewDeps } from '@/reviews/trip-deps';

/** REQ-11405 · POST /api/reviews/viaje — guarda la reseña de un viaje (enlace firmado del correo post-viaje). */
export async function POST(request: NextRequest) {
  const parsed = tripReviewInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'datos inválidos' }, { status: 400 });
  const result = await submitTripReview(parsed.data, tripReviewDeps());
  if (result === 'not_found') return NextResponse.json({ error: 'reserva no encontrada' }, { status: 404 });
  if (result === 'not_allowed') return NextResponse.json({ error: 'todavía no se puede reseñar' }, { status: 409 });
  return NextResponse.json({ ok: true });
}
