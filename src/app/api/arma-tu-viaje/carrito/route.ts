import { NextResponse } from 'next/server';
import { deleteCarritoLine, getCarrito, postCarrito, type CarritoResponse } from '@/cart/carrito';
import { carritoDeps } from '@/cart/carrito-deps';
import { CART_COOKIE, readCookie } from '@/cart/lib/priced-piece';

export const dynamic = 'force-dynamic';

/**
 * REQ-11163 (ola 10, PR 3 de 4): carrito en servidor de «Arma tu viaje». GET lee, POST agrega desde la ficha y DELETE
 * quita una línea. Solo arma dependencias; la lógica vive en `src/cart/carrito.ts`. Con CART_ADD_ENABLED apagada: 404.
 * Nunca se guarda en caché del borde (respuesta por dueño, `private, no-store`).
 */
const hostOf = (req: Request) => req.headers.get('host') ?? new URL(req.url).host;

function reply(r: CarritoResponse): NextResponse {
    const res = r.status === 404 && r.body === null ? new NextResponse(null, { status: 404 }) : NextResponse.json(r.body, { status: r.status });
    res.headers.set('Cache-Control', 'private, no-store');
    if (r.setCookie) res.headers.append('Set-Cookie', r.setCookie);
    return res;
}

const cookieOf = (req: Request) => readCookie(req.headers.get('cookie'), CART_COOKIE);

export async function GET(req: Request) {
    return reply(await getCarrito(await carritoDeps(hostOf(req)), cookieOf(req)));
}

export async function POST(req: Request) {
    // REQ-12262: sin JSON no se atiende: un formulario de otro sitio no puede crear ni reemplazar el carrito.
    if (!req.headers.get('content-type')?.startsWith('application/json')) return new NextResponse(null, { status: 415 });
    const body = await req.json().catch(() => null);
    return reply(await postCarrito(await carritoDeps(hostOf(req)), cookieOf(req), body));
}

export async function DELETE(req: Request) {
    const body = await req.json().catch(() => null);
    return reply(await deleteCarritoLine(await carritoDeps(hostOf(req)), cookieOf(req), body));
}
