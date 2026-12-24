import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { datosOperadorDeps } from '@/reservas-proveedor/deps';
import { cartLang } from '@/cart/lib/copy';
import { leerRefPieza } from '@/cart/lib/ref-pieza';
import { enviarDatosOperador } from '@/reservas-proveedor/datos-operador';
import { rutaDatos } from '@/reservas-proveedor/lib/datos-operador';
import { loginUrlFor } from '@/accounts/lib/booking-identity';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/**
 * REQ-11667: el titular manda al operador los datos que pide su convenio (formulario de /mi-cuenta/reservas/<folio>/datos).
 * REQ-11732: en una pieza del carrito, el enlace firmado del viaje (`?t=`) vale en lugar de la sesión.
 * 404 sin sesión del titular, desde otro origen o si no hay nada pendiente. Responde con un 303 a la misma página.
 */
export async function POST(request: Request, ctx: { params: Promise<{ ref: string }> }) {
    const notFound = () => NextResponse.json({ error: 'not_found' }, { status: 404, headers: HEADERS });
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return notFound();
    const ref = decodeURIComponent((await ctx.params).ref).slice(0, 60);
    const sp = new URL(request.url).searchParams;
    const idioma = cartLang(sp.get('idioma')); // REQ-11895
    const t = leerRefPieza(ref) ? sp.get('t') : null;
    const email = t ? null : (await auth().catch(() => null))?.user?.email;
    if (!t && !email) return NextResponse.redirect(new URL(loginUrlFor(rutaDatos(ref, { idioma })), request.url), 303);
    const form = Object.fromEntries((await request.formData().catch(() => new FormData())).entries());
    const res = await enviarDatosOperador(ref, t ? { t } : email!, form, datosOperadorDeps(process.env as Record<string, string | undefined>)).catch((e) => {
        console.error('[mi-cuenta] datos operador:', (e as Error)?.message ?? e);
        return { r: 'error' as const };
    });
    if (res.r === 'no_encontrada') return notFound();
    const q = { resultado: res.r, ...('campo' in res && res.campo ? { campo: res.campo } : {}), ...(t ? { t } : {}), idioma };
    return NextResponse.redirect(new URL(rutaDatos(ref, q), request.url), 303);
}
