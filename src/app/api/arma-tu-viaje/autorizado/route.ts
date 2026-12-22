import { NextResponse } from 'next/server';
import { quitarDeViaje } from '@/cart/viaje-deps';

export const dynamic = 'force-dynamic';

/** REQ-11701 (dictamen 21-12-2026, condición 7): «Quitar servicio» y «Quitar tarjeta» con el enlace firmado, también sin cuenta. Funciona aun con CART_CHECKOUT_ON apagada. */
export async function DELETE(req: Request) {
    const body = await req.json().catch(() => null);
    const r = await quitarDeViaje(process.env as Record<string, string | undefined>, body)
        .catch((e) => { console.error('[autorizado] falló', e); return { status: 502 as const, ok: false }; });
    return NextResponse.json({ ok: r.ok }, { status: r.status, headers: { 'Cache-Control': 'private, no-store' } });
}
