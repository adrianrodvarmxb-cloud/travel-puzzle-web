/** REQ-11311: archivo de verificación de Google Search Console. Siempre disponible (Google lo vuelve a revisar). */
import { searchConsoleFileBody } from '@/seo/lib/search-console';

export const dynamic = 'force-static';

export function GET() {
    return new Response(searchConsoleFileBody(), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
