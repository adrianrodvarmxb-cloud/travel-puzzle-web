import { NextResponse } from 'next/server';
import { NextRequest } from 'next/server';
import { freeTourClient } from '@/lib/api/freetour-client';
import { cached, cacheKey, POLICY } from '@/cache/edge';
import { proxyError, publicEvents, publicTourId } from '@/lib/api/lib/public-proxy';

/** GET /api/freetour/tours/[id]/events — salidas en vivo. REQ-11006: id numérico, solo id/tourId/idioma/fechas. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const tourId = publicTourId((await params).id);
  if (!tourId) return NextResponse.json({ error: 'Id no válido' }, { status: 400 });
  try {
    // REQ-11531: un minuto compartido por tour; un error no se guarda.
    return NextResponse.json(await cached(cacheKey('disponibilidad-freetour', { tourId }), POLICY.disponibilidad, async () => publicEvents(await freeTourClient.fetchEventsByTourId(tourId))));
  } catch (error) {
    console.error('FreeTour events API proxy error:', error);
    const r = proxyError(error);
    return NextResponse.json(r.body, { status: r.status });
  }
}
