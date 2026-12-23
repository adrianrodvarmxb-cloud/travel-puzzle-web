import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requestLoginLink } from '@/accounts/login';
import { loginDeps } from '@/accounts/deps';
import { ACCOUNTS_ENABLED } from '@/lib/features';

export const dynamic = 'force-dynamic';

/** REQ-1599: manda el enlace para entrar. Responde igual exista o no la cuenta. */
export async function POST(request: Request) {
    if (!ACCOUNTS_ENABLED) return NextResponse.json({ error: 'No disponible' }, { status: 404 });
    const parsed = z.object({ email: z.string().trim().email().max(254), volver: z.string().max(512).optional() }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Escribe un correo válido' }, { status: 400 });
    const sent = await requestLoginLink(parsed.data.email, await loginDeps(), parsed.data.volver); // REQ-11075: el enlace regresa a la reserva
    if (sent === 'error') return NextResponse.json({ error: 'No pudimos enviarlo' }, { status: 502 }); // REQ-11986
    return NextResponse.json({ ok: true });
}
