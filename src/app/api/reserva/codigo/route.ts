import { NextResponse } from 'next/server';
import { entrarConCodigo, pedirCodigo, type CodigoDeps } from '@/booking/codigo-acceso';
import { CODIGO_RESERVA_ON } from '@/booking/lib/codigo-acceso';
import { createBookingRepo } from '@/booking/repository';
import { cacheKvText } from '@/cache/kv-binding';
import { getPrisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// REQ-3405: manda el código al Worker de Mila (misma llave que los avisos).
async function enviar(telefono: string, codigo: string) {
    const url = `${new URL(process.env.MILA_AVISOS_URL ?? '').origin}/api/avisos/codigo-reserva`;
    const r = await fetch(url, {
        method: 'POST', signal: AbortSignal.timeout(10_000),
        headers: { authorization: `Bearer ${process.env.MILA_AVISOS_SECRET}`, 'content-type': 'application/json' },
        body: JSON.stringify({ telefono, codigo }),
    });
    if (!r.ok) throw new Error(`Mila ${r.status}`);
}

// REQ-3405: { folio } pide el código; { folio, codigo } entra.
export async function POST(request: Request) {
    const kv = cacheKvText();
    if (!CODIGO_RESERVA_ON || !kv) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const body = (await request.json().catch(() => null)) as { folio?: unknown; codigo?: unknown } | null;
    const repo = createBookingRepo(getPrisma());
    const deps: CodigoDeps = { buscar: (ref) => repo.findByRef(ref), kv, enviar, bytes: () => crypto.getRandomValues(new Uint8Array(3)), ahora: Date.now };
    if (body?.codigo === undefined) {
        await pedirCodigo(body?.folio, deps);
        return NextResponse.json({ ok: true });
    }
    const token = await entrarConCodigo(body.folio, body.codigo, deps);
    return token ? NextResponse.json({ url: `/reserva/${token}` }) : NextResponse.json({ error: 'codigo' }, { status: 401 });
}
