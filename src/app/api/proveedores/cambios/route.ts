import { NextResponse } from 'next/server';
import { cambiosAplicar, cambiosDeps, cambiosEncendido } from '@/proveedores/deps';
import { aplicarCambios, recibirLista } from '@/proveedores/cambios';
import { cronAutorizado } from '@/ops/lib/cron-auth';

export const dynamic = 'force-dynamic';

/** REQ-10885: lista diaria de cambios de proveedores sin API. Sin PROVEEDORES_CAMBIOS_SECRET cargado responde 401. Nunca devuelve netos. */
export async function POST(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.PROVEEDORES_CAMBIOS_SECRET))
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const env = process.env as Record<string, string | undefined>;
    if (!cambiosEncendido(env)) return NextResponse.json({ success: true, skipped: 'cambios_off' });
    const deps = cambiosDeps(env);
    const r = await recibirLista(await request.text(), deps);
    if (!r.ok) return NextResponse.json({ success: false, motivos: r.motivos }, { status: 400 });
    const aplicacion = cambiosAplicar(env) ? await aplicarCambios(deps) : null;
    return NextResponse.json({ success: true, recibidos: r.recibidos, repetidos: r.repetidos, ignorados: r.ignorados, aplicacion });
}
