/** REQ-11034: /viajes/{destino} → 301 al hub del país en /destinos, o a /destinos (antes 404). */
import { viajesHubResponse } from '../viajes-hub-response';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ destino: string }> }) {
    const { destino } = await params;
    return viajesHubResponse(request.url, decodeURIComponent(destino));
}
