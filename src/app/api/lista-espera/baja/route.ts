import { NextRequest, NextResponse } from 'next/server';
import { waitlistOn } from '@/waitlist/lib/flag';
import { tokenShapeOk } from '@/waitlist/lib/token';
import { cancelByToken } from '@/waitlist/deps';

export const dynamic = 'force-dynamic';

/** REQ-11409: «Sí, sácame de la lista» (botón de /lista-de-espera/<token>?baja=1). Tras la bandera; apagada, 404. */
// REQ-11409
export async function POST(request: NextRequest) {
    if (!waitlistOn(process.env.ADULT_CONTACT_CHECK_ENABLED, request.headers.get('host'))) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const token = String((await request.formData().catch(() => null))?.get('token') ?? '');
    if (!tokenShapeOk(token)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    // REQ-11985: «listo» solo si se guardó; si la base falla, se avisa y se puede reintentar.
    let destino: string;
    try {
        destino = (await cancelByToken(token)) ? 'hecho=1' : 'baja=1';
    } catch (e) {
        console.error('[lista-espera] baja', (e as Error).message);
        destino = 'baja=1&error=1';
    }
    return NextResponse.redirect(new URL(`/lista-de-espera/${token}?${destino}`, request.url), 303);
}
