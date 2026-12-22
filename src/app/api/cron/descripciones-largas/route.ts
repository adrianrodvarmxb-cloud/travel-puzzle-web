import { NextResponse } from 'next/server';
import { cronAutorizado } from '@/ops/lib/cron-auth';

export const dynamic = 'force-dynamic';

/**
 * REQ-11702 (ola 1 de REQ-11688): cron de descripciones largas de las fichas de FREETOUR con sus reseñas.
 * Interruptor sin variable nueva: palabra «descripciones-largas» en LOCALE_URLS_ENABLED (entra APAGADO).
 */
export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const env = process.env as Record<string, string | undefined>;
    const { largasDeps, largasEncendidas } = await import('@/seo/descripcion-larga-deps');
    if (!largasEncendidas(env)) return NextResponse.json({ success: true, skipped: true });
    const { correrLargas } = await import('@/seo/descripcion-larga-cron');
    const r = await correrLargas(await largasDeps(env));
    return NextResponse.json({ success: r.ok, ...r });
}
