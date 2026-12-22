import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { datosOperadorDeps } from '@/reservas-proveedor/deps';
import { enviarDatosOperador } from '@/reservas-proveedor/datos-operador';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/**
 * REQ-11667: el titular manda al operador los datos que pide su convenio (formulario de /mi-cuenta/reservas/<folio>/datos).
 * 404 sin sesión del titular, desde otro origen o si no hay nada pendiente. Responde con un 303 a la misma página.
 */
export async function POST(request: Request, ctx: { params: Promise<{ ref: string }> }) {
    const notFound = () => NextResponse.json({ error: 'not_found' }, { status: 404, headers: HEADERS });
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return notFound();
    const session = await auth().catch(() => null);
    const email = session?.user?.email;
    if (!email) return NextResponse.redirect(new URL('/mi-cuenta/entrar', request.url), 303);
    const ref = decodeURIComponent((await ctx.params).ref).slice(0, 60);
    const form = Object.fromEntries((await request.formData().catch(() => new FormData())).entries());
    const res = await enviarDatosOperador(ref, email, form, datosOperadorDeps(process.env as Record<string, string | undefined>)).catch((e) => {
        console.error('[mi-cuenta] datos operador:', (e as Error)?.message ?? e);
        return { r: 'error' as const };
    });
    if (res.r === 'no_encontrada') return notFound();
    const q = res.r === 'invalido' ? `resultado=invalido&campo=${res.campo}` : `resultado=${res.r}`;
    return NextResponse.redirect(new URL(`/mi-cuenta/reservas/${encodeURIComponent(ref)}/datos?${q}`, request.url), 303);
}
