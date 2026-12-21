import { NextResponse } from 'next/server';
import { autorizarViaje } from '@/cart/autorizar';
import { autorizarDeps } from '@/cart/autorizar-deps';
import { CART_COOKIE, readCookie } from '@/cart/lib/priced-piece';
import { auth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** REQ-11701 (dictamen 21-12-2026): «Autorizar y pagar mi viaje». Con CART_CHECKOUT_ON apagada: 404. */
export async function POST(req: Request) {
    const host = req.headers.get('host') ?? new URL(req.url).host;
    const body = await req.json().catch(() => null);
    const session = await auth().catch(() => null);
    try {
        const r = await autorizarViaje(await autorizarDeps(host), readCookie(req.headers.get('cookie'), CART_COOKIE), body, session?.user?.id ?? null);
        const res = r.status === 404 && r.body === null ? new NextResponse(null, { status: 404 }) : NextResponse.json(r.body, { status: r.status });
        res.headers.set('Cache-Control', 'private, no-store');
        return res;
    } catch (e) {
        console.error('[autorizar] falló', e);
        return NextResponse.json({ ok: false, error: 'No pudimos preparar tu pago. Intenta de nuevo o escríbenos por WhatsApp.' }, { status: 502 });
    }
}
