import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { getD1, getPrisma } from '@/lib/prisma';
import { createBookingRepo } from '@/booking/repository';
import { endpointValido, textoAviso, type TipoAviso } from '@/pwa/lib/push';
import { correoPush, type PushDb } from '@/pwa/push';

export const dynamic = 'force-dynamic';
const db = () => getD1() as unknown as PushDb;
const Alta = z.object({ endpoint: z.string().refine(endpointValido), lang: z.enum(['es', 'en', 'pt', 'fr', 'it', 'de']), token: z.string().min(1).max(200).optional() });

/** REQ-12520: alta de un teléfono. Prueba de que la reserva es suya: el enlace privado o la sesión de su cuenta. */
export async function POST(request: Request) {
    const p = Alta.safeParse(await request.json().catch(() => null));
    if (!p.success) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    const { endpoint, lang, token } = p.data;
    const email = token ? (await createBookingRepo(getPrisma()).findByToken(token))?.email : (await auth().catch(() => null))?.user?.email;
    if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const url = token ? `/reserva/${encodeURIComponent(token)}` : '/mi-cuenta/reservas';
    // shortcut: un teléfono guarda un solo correo (el último); si hay quien reserve con dos, la llave pasa a (endpoint, email).
    await db().prepare(`INSERT INTO "PushSubscription" ("endpoint","email","lang","url") VALUES (?,?,?,?) ON CONFLICT("endpoint") DO UPDATE SET "email" = excluded."email", "lang" = excluded."lang", "url" = excluded."url"`)
        .bind(endpoint, correoPush(email), lang, url).run();
    return NextResponse.json({ ok: true });
}

/** El service worker pide el texto del aviso. Sin datos personales; la dirección del aviso es secreta. */
export async function GET(request: Request) {
    const endpoint = new URL(request.url).searchParams.get('e') ?? '';
    const f = await db().prepare(`SELECT "lang", "url", "tipo" FROM "PushSubscription" WHERE "endpoint" = ?`).bind(endpoint).first<{ lang: string; url: string; tipo: TipoAviso }>();
    if (!f) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    return NextResponse.json({ body: textoAviso(f.lang, f.tipo), url: f.url }, { headers: { 'Cache-Control': 'no-store' } });
}
