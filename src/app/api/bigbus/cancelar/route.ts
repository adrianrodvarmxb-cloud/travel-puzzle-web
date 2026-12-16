import { NextResponse } from 'next/server';
import { z } from 'zod';
import { purchaseDeps } from '@/octo/deps';
import { cancelPurchase } from '@/octo/purchase';
import { sessionIdentity } from '@/accounts/booking-session';

export const dynamic = 'force-dynamic';

// REQ-11369: el correo ya no basta; manda el de la sesión. Se acepta en el cuerpo solo por compatibilidad.
const bodySchema = z.object({ ref: z.string().trim().min(5).max(40), email: z.string().trim().email().max(160).optional() });

const MESSAGES = {
    disabled: { status: 404, error: 'No disponible.' },
    not_found: { status: 404, error: 'No encontramos una compra con ese folio en tu cuenta.' },
    not_cancellable: { status: 409, error: 'Esta compra ya no se puede cancelar en línea. Escríbenos y te ayudamos.' },
    error: { status: 502, error: 'No pudimos cancelar en este momento. Intenta de nuevo o escríbenos.' },
} as const;

/** REQ-3421, REQ-11369: el titular cancela su compra directa de Big Bus (sesión + folio). */
export async function POST(request: Request) {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Escribe tu folio.' }, { status: 400 });
    // REQ-11369: solo con sesión; el correo es el de la sesión (con la regla de cuenta obligatoria encendida).
    const who = await sessionIdentity(parsed.data.email);
    if (!who.ok || !who.email) return NextResponse.json({ error: 'Entra a tu cuenta para cancelar.', code: 'login_required' }, { status: 401 });
    const r = await cancelPurchase({ ref: parsed.data.ref, email: who.email }, purchaseDeps());
    if (r === 'cancelled') return NextResponse.json({ ok: true });
    const m = MESSAGES[r];
    return NextResponse.json({ error: m.error }, { status: m.status });
}
