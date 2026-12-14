import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { accountSelfCancelDeps } from '@/accounts/deps';
import { requestSelfCancel } from '@/accounts/self-cancel';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/**
 * REQ-11398: el titular cancela su reserva de Tangol dentro del plazo sin cargo (formulario de
 * /mi-cuenta/reservas/<folio>/cancelar). 404 con `TANGOL_RESERVA_AUTO_ENABLED` apagada, sin sesión del titular o
 * desde otro origen. No reembolsa: el PO lo aprueba cuando Tangol devuelva. Responde con un 303 a la misma página.
 */
export async function POST(request: Request, ctx: { params: Promise<{ ref: string }> }) {
    const notFound = () => NextResponse.json({ error: 'not_found' }, { status: 404, headers: HEADERS });
    if (process.env.TANGOL_RESERVA_AUTO_ENABLED !== 'true') return notFound();
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return notFound();
    const session = await auth().catch(() => null);
    const email = session?.user?.email;
    if (!email) return NextResponse.redirect(new URL('/mi-cuenta/entrar', request.url), 303);
    const ref = decodeURIComponent((await ctx.params).ref).slice(0, 60);
    const code = await requestSelfCancel(ref, email, accountSelfCancelDeps()).catch((e) => {
        console.error('[mi-cuenta] cancelar:', (e as Error)?.message ?? e);
        return 'error' as const;
    });
    if (!code) return notFound();
    return NextResponse.redirect(new URL(`/mi-cuenta/reservas/${encodeURIComponent(ref)}/cancelar?resultado=${code}`, request.url), 303);
}
