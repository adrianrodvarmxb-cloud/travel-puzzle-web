import { NextResponse } from 'next/server';
import { purchaseInputSchema } from '@/octo/lib/purchase';
import { purchaseErrorMessage } from '@/octo/lib/public-view';
import { purchaseDeps } from '@/octo/deps';
import { startPurchase } from '@/octo/purchase';
import { conCookieDeFolio } from '@/trips/lib/folio-cookie';
import { sessionIdentity } from '@/accounts/booking-session';

export const dynamic = 'force-dynamic';

/** REQ-3418, REQ-3423: aparta en Big Bus y devuelve el enlace de Stripe. Sin bandera responde 404. */
export async function POST(request: Request) {
    const body = await request.json().catch(() => null);
    const parsed = purchaseInputSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'Revisa tus datos: nombre, correo, teléfono y aviso de privacidad.' }, { status: 400 });
    // REQ-11075: solo con sesión y con el correo verificado de la sesión.
    const who = await sessionIdentity(parsed.data.email);
    if (!who.ok) return NextResponse.json({ error: 'Entra a tu cuenta para reservar.', code: 'login_required' }, { status: 401 });
    parsed.data.email = who.email;
    const r = await startPurchase(parsed.data, purchaseDeps(request.headers.get('host')));
    if (r.ok) return conCookieDeFolio(NextResponse.json({ url: r.url, ref: r.ref }), process.env, r.ref); // REQ-12263
    const m = purchaseErrorMessage(r.code);
    return NextResponse.json({ error: m.message, code: r.code }, { status: m.status });
}
