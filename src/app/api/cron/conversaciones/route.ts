import { NextResponse } from 'next/server';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { relevarGuia } from '@/agente/conversacion';
import { conversacionDeps } from '@/agente/conversacion-deps';

export const dynamic = 'force-dynamic';

/** REQ-12275: la llama el cron del Worker cada 10 minutos. */
export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const resumen = await relevarGuia(conversacionDeps(process.env as Record<string, string | undefined>));
    if (resumen.revisadas) console.log('[conversaciones]', JSON.stringify(resumen));
    return NextResponse.json({ success: true, ...resumen });
}
