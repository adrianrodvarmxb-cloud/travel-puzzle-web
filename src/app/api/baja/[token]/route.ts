import { NextResponse } from 'next/server';
import { unsubscribe } from '@/marketing/unsubscribe';
import { marketingRepo } from '@/marketing/deps';

export const dynamic = 'force-dynamic';

/**
 * REQ-11203: baja en un clic desde el buzón (RFC 8058, List-Unsubscribe-Post). El cliente de correo hace POST sin
 * sesión; el token es el único dato. Responde 200 aunque ya estuviera dado de baja.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const out = await unsubscribe(token, { repo: marketingRepo(), now: new Date().toISOString(), log: console.warn });
    if (out === 'ok') return NextResponse.json({ ok: true });
    return NextResponse.json({ ok: false }, { status: out === 'unknown' ? 404 : 503 });
}
