// REQ-11430 (decisión 44, REQ-10621): Mila lee el carrito «Arma tu viaje» del cliente, solo lectura, con el código que
// viaja oculto en el mensaje de «Revisar mi viaje con Mila». Detrás de la llave del agente, AGENTE_CLIENTES_ON y
// CART_ADD_ENABLED = "mila" (o "mila-preview" en versiones sin tráfico); si no, 404 como si no existiera.
import { NextRequest, NextResponse } from 'next/server';
import { clientesEncendido } from '@/agente/lib/cliente';
import { carritoMilaOn } from '@/cart/lib/mila';
import { isPreviewHost } from '@/ficha/lib/flags';
import { puerta, sinCache } from '../respuesta';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    const no = puerta(req); if (no) return no;
    const env = process.env as Record<string, string | undefined>;
    const host = req.headers.get('host');
    if (!clientesEncendido(env) || !carritoMilaOn(env, isPreviewHost(host))) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    try {
        const [{ carritoParaMila }, { carritoMilaDeps }] = await Promise.all([import('@/cart/carrito-mila'), import('@/cart/carrito-deps')]);
        const r = await carritoParaMila(await carritoMilaDeps(true), (req.nextUrl.searchParams.get('codigo') ?? '').slice(0, 80));
        return NextResponse.json(r.body, { status: r.status, ...sinCache });
    } catch (e) {
        console.error('[agente] carrito:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}
