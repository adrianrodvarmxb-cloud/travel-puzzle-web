import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { ACCOUNTS_ENABLED } from '@/lib/features';
import { quitarTarjetasDeCuenta } from '@/payments/deps';

export const dynamic = 'force-dynamic';

/** REQ-11701 (dictamen 21-12-2026, condición 7): quitar las tarjetas guardadas de la cuenta con sesión iniciada. */
export async function DELETE() {
    const s = ACCOUNTS_ENABLED ? await auth().catch(() => null) : null;
    const id = s?.user?.id;
    if (!id) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    try {
        const quitadas = await quitarTarjetasDeCuenta(id);
        return NextResponse.json({ ok: true, quitadas });
    } catch (e) {
        console.error('[cuenta/tarjeta] no se pudo quitar', e);
        return NextResponse.json({ error: 'No pudimos quitar tu tarjeta. Escríbenos a info@travelpuzzle.com.mx.' }, { status: 502 });
    }
}
