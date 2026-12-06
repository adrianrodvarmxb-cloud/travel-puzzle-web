/**
 * REQ-11034: respuesta 301 de /viajes y /viajes/{destino} (route handlers). Next `permanentRedirect` daría 308; la
 * auditoría pide 301. Los hubs de país se leen del árbol de destinos (caché de 5 min); si la base falla, a /destinos.
 */
import { viajesHubLocation } from '@/trips/lib/viajes-hub';
import { getDestinations, primeraPiezaOn } from '@/destinations/server';

export async function viajesHubResponse(requestUrl: string, destino: string | null): Promise<Response> {
    if (!primeraPiezaOn()) return new Response('Not found', { status: 404 });
    const hubs = await getDestinations().then((t) => new Set(t.map((c) => c.slug)), () => new Set<string>());
    const location = new URL(viajesHubLocation(destino, hubs), requestUrl).toString();
    return new Response(null, { status: 301, headers: { location, 'cache-control': 'public, max-age=3600' } });
}
