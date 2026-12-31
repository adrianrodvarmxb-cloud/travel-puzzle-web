import { NextResponse } from 'next/server';
import { NextRequest } from 'next/server';
import { freeTourClient } from '@/lib/api/freetour-client';
import { cached, cacheKey, POLICY } from '@/cache/edge';
import { proxyError, publicTour, publicTourId } from '@/lib/api/lib/public-proxy';

/** GET /api/freetour/tours/[id] — ficha en vivo. REQ-11006: id numérico, solo campos públicos, error sin detalles internos. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const tourId = publicTourId((await params).id);
  if (!tourId) return NextResponse.json({ error: 'Id no válido' }, { status: 400 });
  try {
    // REQ-12267: un minuto compartido; repetir la visita no vuelve a llamar a FREETOUR.
    return NextResponse.json(await cached(cacheKey('ft-tour', { tourId }), POLICY.disponibilidad, async () => publicTour(await freeTourClient.fetchTourById(tourId))));
  } catch (error) {
    console.error('FreeTour API proxy error:', error);
    const r = proxyError(error);
    return NextResponse.json(r.body, { status: r.status });
  }
}
