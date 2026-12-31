import { isOrdenNoFreetourPrimero } from '@/tours/lib/orden-origen'; // REQ-11116
import { paidInRecommendations } from '@/booking/lib/flags';
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '@/lib/prisma';
import { loadMapCities, loadCityCard, loadPlaceCard } from '@/map/load';
import { visibilityFromEnv } from '@/trips/lib/visibility';
import { cached, cacheKey } from '@/cache/edge';
import { withRetry } from '@/tours/lib/d1-load';

/**
 * Datos del mapa del inicio.
 * - GET /api/map/cities           → ciudades con tours y su ubicación (caché de 1 día)
 * - GET /api/map/cities?cityId=N  → tarjeta de la ciudad: total y 3 tours (regla 60/40)
 * - GET /api/map/cities?place=K    → tarjeta de un lugar que solo tiene viajes (REQ-1578)
 */
export async function GET(request: NextRequest) {
  const prisma = getPrisma();
  // REQ-1575: los viajes propios y de agencia salen en el mapa según OWN_TOURS_ENABLED.
  const vis = visibilityFromEnv(process.env as Record<string, string | undefined>);
  const place = request.nextUrl.searchParams.get('place');
  const todas = () => cached(cacheKey('map-cities', { own: String(vis.own), v: '3' }), { ttlSec: 86400, staleSec: 7 * 86400 }, () => withRetry(() => loadMapCities({ prisma, vis }))); // REQ-032
  // REQ-12267: lo que no está en la lista del mapa no llega a la base. Lista vacía (falló la carga) = no se filtra.
  const fuera = async (es: (c: { cityId: number; place?: string }) => boolean) => { const l = await todas(); return l.length > 0 && !l.some(es); };
  if (place !== null) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(place) || place.length > 120) return NextResponse.json({ error: 'place inválido' }, { status: 400 });
    if (await fuera((c) => c.place === place)) return NextResponse.json({ error: 'sin viajes' }, { status: 404 });
    const card = await cached(cacheKey('map-place', { place, own: String(vis.own) }), { ttlSec: 3600, staleSec: 86400 }, () => withRetry(() => loadPlaceCard(place, { prisma, vis })));
    if (!card) return NextResponse.json({ error: 'sin viajes' }, { status: 404 });
    return NextResponse.json(card, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600' } });
  }
  const cityId = Number(request.nextUrl.searchParams.get('cityId'));
  if (request.nextUrl.searchParams.has('cityId')) {
    if (!Number.isInteger(cityId) || cityId <= 0) return NextResponse.json({ error: 'cityId inválido' }, { status: 400 });
    if (await fuera((c) => c.cityId === cityId)) return NextResponse.json({ error: 'sin tours' }, { status: 404 });
    const includePaid = paidInRecommendations(process.env);
    const orden = isOrdenNoFreetourPrimero(process.env as Record<string, string | undefined>); // REQ-11116
    // REQ-032: caché compartida 1 h (antes cada clic consultaba D1).
    const card = await cached(cacheKey('map-city', { cityId, includePaid, own: String(vis.own), v: '3', orden: String(orden) }), { ttlSec: 3600, staleSec: 86400 }, () => withRetry(() => loadCityCard(cityId, { prisma, includePaid, vis, orden })));
    if (!card) return NextResponse.json({ error: 'sin tours' }, { status: 404 });
    return NextResponse.json(card, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600' } });
  }
  const cities = await todas();
  return NextResponse.json(cities, {
    headers: { 'Cache-Control': cities.length ? 'public, max-age=3600, s-maxage=86400' : 'no-store' },
  });
}
