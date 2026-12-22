// REQ-11692 (plan firmado por Adri el 20-12-2026; frente #1560): Mila avisa que quien mandó el formulario ya abrió el
// WhatsApp, con el código oculto del botón (zoefel-mila REQ-112). Así no le sale el recordatorio. Detrás de la llave del
// agente y de RECORDATORIO_CONTACTO_ON; si no, 404 como si no existiera.
import { NextRequest, NextResponse } from 'next/server';
import { RECORDATORIO_CONTACTO_ON } from '@/contact/lib/seguimiento';
import { puerta, sinCache } from '../respuesta';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
    const no = puerta(req); if (no) return no;
    if (!RECORDATORIO_CONTACTO_ON) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const body = (await req.json().catch(() => null)) as { codigo?: unknown } | null;
    try {
        const [{ marcarInicioLead, createSeguimientoRepo }, { seguimientoDb }] = await Promise.all([import('@/contact/seguimiento'), import('@/contact/deps')]);
        const r = await marcarInicioLead({ enabled: true, repo: createSeguimientoRepo(await seguimientoDb()), now: () => new Date() }, body?.codigo);
        return NextResponse.json(r.body, { status: r.status, ...sinCache });
    } catch (e) {
        console.error('[agente] contacto-inicio:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}
