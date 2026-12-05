/** REQ-11034: /viajes → 301 a /destinos (antes 404). */
import { viajesHubResponse } from './viajes-hub-response';

export const dynamic = 'force-dynamic';

export function GET(request: Request) {
    return viajesHubResponse(request.url, null);
}
