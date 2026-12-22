import { NextResponse } from 'next/server';
import { milaChatOn, milaMensajeSchema } from '@/booking/lib/mila-chat';
import { contextoFirmado, pedirAMilaWeb } from '@/booking/mila-chat';

export const dynamic = 'force-dynamic';

/** REQ-11767: mensaje de la ventana de Mila en la página de compra. Apagada, 404. El tope por IP va en worker.ts (REQ-11005). */
export async function POST(request: Request) {
    const env = process.env as Record<string, string | undefined>;
    if (!milaChatOn(env, request.headers.get('host'))) return NextResponse.json({ error: 'No disponible' }, { status: 404 });
    const m = milaMensajeSchema.safeParse(await request.json().catch(() => null));
    if (!m.success || !(await contextoFirmado(m.data, env.MILA_AVISOS_SECRET))) return NextResponse.json({ error: 'Mensaje inválido' }, { status: 400 });
    try {
        return NextResponse.json({ burbujas: await pedirAMilaWeb(m.data, env) });
    } catch (e) {
        console.error(`[mila-chat] ${(e as Error).message}`);
        return NextResponse.json({ error: 'Mila no pudo contestar' }, { status: 502 });
    }
}
