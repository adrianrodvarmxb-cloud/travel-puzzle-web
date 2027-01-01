import { NextResponse } from 'next/server';
import { requestInputSchema } from '@/trips/schemas/request';
import { submitRequest } from '@/trips/requests';
import { anyTripsVisible, requestDeps } from '@/trips/public-load';
import { startRequestHold } from '@/payments/hold';
import { holdDeps } from '@/payments/deps';
import { sessionIdentity } from '@/accounts/booking-session';
import { conCookieDeFolio } from '@/trips/lib/folio-cookie';
import { addonsPickOn } from '@/trips/lib/addon-pick';

export const dynamic = 'force-dynamic';

/** Solicitud de cotización desde la ficha del viaje (gate M). */
export async function POST(request: Request) {
    if (!anyTripsVisible()) return NextResponse.json({ error: 'No disponible' }, { status: 404 });
    const body = await request.json().catch(() => null);
    const parsed = requestInputSchema.safeParse(body);
    if (!parsed.success) {
        const first = parsed.error.issues[0];
        return NextResponse.json({ error: first?.path.includes('website') ? 'No se pudo enviar' : first?.message && !first.message.startsWith('Invalid') ? first.message : 'Revisa los datos del formulario' }, { status: 400 });
    }
    // REQ-11075: solo con sesión y con el correo verificado de la sesión.
    const who = await sessionIdentity(parsed.data.email);
    if (!who.ok) return NextResponse.json({ error: 'Entra a tu cuenta para enviar la solicitud.', code: 'login_required' }, { status: 401 });
    parsed.data.email = who.email;
    // REQ-11226: los adicionales elegidos solo cuentan con FICHA_ADDONS_ENABLED ("panel"/"panel-preview").
    const host = request.headers.get('host') ?? new URL(request.url).host;
    const deps = { ...(await requestDeps()), addonsEnabled: addonsPickOn(process.env.FICHA_ADDONS_ENABLED, host) };
    const r = await submitRequest(parsed.data, deps);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: 409 });
    // REQ-3482: con STRIPE_HOLD_ENABLED la solicitud sigue al checkout con la tarjeta en retención; apagada, todo igual que hoy.
    // REQ-11382: si cancela en Stripe, vuelve a la ficha de donde salió (solo rutas /viajes/…; lo valida cancelUrlRetencion).
    const volver = typeof body?.volver === 'string' && /^(\/[a-z]{2})?\/viajes\//.test(body.volver) ? body.volver.slice(0, 200) : null;
    const hold = await startRequestHold(r.ref, holdDeps(), { volver });
    return conCookieDeFolio(NextResponse.json(hold ? { ref: r.ref, checkoutUrl: hold.url } : { ref: r.ref }), process.env, r.ref); // REQ-12263
}
