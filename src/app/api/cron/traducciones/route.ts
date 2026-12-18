import { NextResponse } from 'next/server';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { traduccionesModo } from '@/traducciones/lib/modo';
import { correrTraducciones } from '@/traducciones/cron';

export const dynamic = 'force-dynamic';

/**
 * REQ-11427 / REQ-11033 / REQ-11529: cron de traducciones (worker.ts la llama cada 3 minutos con CRON_SECRET). Traduce pocos
 * viajes publicados y tours de Tangol por corrida con Workers AI, sin pisar lo editado a mano.
 * Interruptor sin variable nueva: palabras «traducir-viajes» / «traducir-tours» en LOCALE_URLS_ENABLED (entra APAGADO).
 */
export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) // REQ-11024
    {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const env = process.env as Record<string, string | undefined>;
    const modo = traduccionesModo(env);
    if (!modo.viajes && !modo.tours) return NextResponse.json({ success: true, skipped: true });
    const { traduccionesDeps } = await import('@/traducciones/deps');
    const r = await correrTraducciones(await traduccionesDeps(env, new Date()));
    return NextResponse.json({ success: r.ok, ...r });
}
