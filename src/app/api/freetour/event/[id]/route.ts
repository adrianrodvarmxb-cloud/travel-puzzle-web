import { NextResponse } from 'next/server';
import { NextRequest } from 'next/server';
import { freeTourClient } from '@/lib/api/freetour-client';
import { zFTEventDetail } from '@/lib/api/schemas/FTEvent.Schema';
import { cached, cacheKey, POLICY } from '@/cache/edge';
import { proxyError, publicTourId } from '@/lib/api/lib/public-proxy';

/** GET /api/freetour/event/[id] — detalle en vivo del evento (ya pasaba por zFTEventDetail). REQ-11006: id numérico y error sin detalles internos. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const eventId = publicTourId((await params).id);
  if (!eventId) return NextResponse.json({ error: 'Id no válido' }, { status: 400 });
  try {
    // REQ-12468: un minuto compartido, como la ficha del tour (REQ-12267); la reserva vuelve a confirmar con FREETOUR.
    return NextResponse.json(await cached(cacheKey('ft-event', { eventId }), POLICY.disponibilidad, async () => {
      const response = await freeTourClient.fetchEventDetailById(eventId);
      return { data: zFTEventDetail.parse(response.data), status: response.status };
    }));
  } catch (error) {
    console.error('FreeTour event detail API proxy error:', error);
    const r = proxyError(error);
    return NextResponse.json(r.body, { status: r.status });
  }
}
