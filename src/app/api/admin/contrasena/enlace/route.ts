import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requestPasswordLink } from '@/trips/password';
import { passwordDeps } from '@/trips/deps';
import { backgroundOf } from '@/cache/edge';

export const dynamic = 'force-dynamic';

/** Manda el enlace para crear o cambiar la contraseña (solo si la cuenta es ADMIN; responde igual siempre). */
export async function POST(request: Request) {
    const parsed = z.object({ email: z.string().trim().email().max(254) }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Escribe un correo válido' }, { status: 400 });
    // REQ-12267: se responde sin esperar el envío; el tiempo no dice si la cuenta existe.
    const envio = requestPasswordLink(parsed.data.email, await passwordDeps());
    const despues = backgroundOf();
    if (despues) despues(envio.catch((e) => console.error('[gestor] enlace de contraseña:', (e as Error).message)));
    else await envio;
    return NextResponse.json({ ok: true });
}
