import { NextRequest, NextResponse } from 'next/server';
import { waitlistOn, waitlistWhatsappOn } from '@/waitlist/lib/flag';
import { joinWaitlist } from '@/waitlist/join';
import { joinDepsFromEnv } from '@/waitlist/deps';

export const dynamic = 'force-dynamic';

/**
 * REQ-11408 (REQ-11165, PR 3 de 4): «Avísame si se libera». Anota al cliente en la lista de espera de un evento de
 * FREETOUR lleno. Tras la bandera (segundo valor de ADULT_CONTACT_CHECK_ENABLED, lib/flag.ts): apagada responde 404.
 * No manda ningún correo ni WhatsApp: los avisos salen en la ronda (PR 4).
 */
// REQ-11408
export async function POST(request: NextRequest) {
    if (!waitlistOn(process.env.ADULT_CONTACT_CHECK_ENABLED, request.headers.get('host'))) {
        return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }
    const raw = await request.json().catch(() => null);
    // Sin «lista-espera-whatsapp» el aviso es solo por correo: el número no se guarda aunque llegue.
    if (raw && typeof raw === 'object' && !waitlistWhatsappOn(process.env.ADULT_CONTACT_CHECK_ENABLED)) (raw as Record<string, unknown>).aceptaWhatsapp = false;
    try {
        const r = await joinWaitlist(raw, joinDepsFromEnv(process.env as Record<string, string | undefined>));
        if (r.ok) return NextResponse.json({ ok: true, status: r.status }, { status: r.status === 'created' ? 201 : 200 });
        return NextResponse.json({ error: r.code }, { status: r.status });
    } catch (e) {
        console.error('[lista-espera] no se pudo anotar', (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}
