import { NextResponse } from 'next/server';
import { cronAutorizado } from '@/ops/lib/cron-auth';

export const dynamic = 'force-dynamic';

/**
 * REQ-11519: cron de descriptions propias de las fichas (worker.ts la llama cada 3 minutos con CRON_SECRET).
 * Interruptor sin variable nueva: palabra «descripciones-propias» en LOCALE_URLS_ENABLED (entra APAGADO).
 */
export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const env = process.env as Record<string, string | undefined>;
    const { descripcionesDeps, descripcionesEncendidas } = await import('@/seo/descripciones-deps');
    if (!descripcionesEncendidas(env)) return NextResponse.json({ success: true, skipped: true });
    const { correrDescripciones } = await import('@/seo/descripciones-cron');
    const r = await correrDescripciones(await descripcionesDeps(env));
    return NextResponse.json({ success: r.ok, ...r });
}
