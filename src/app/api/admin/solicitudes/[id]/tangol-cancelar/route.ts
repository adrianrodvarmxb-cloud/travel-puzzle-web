import { NextResponse } from 'next/server';
import { requireAdmin } from '@/trips/deps';
import { getPrisma } from '@/lib/prisma';
import { cancelTangolBooking } from '@/tangol/cancel';
import { tangolCancelDepsFromEnv } from '@/tangol/cancel-deps';
import { mensajeCancelacion } from '@/tangol/lib/cancel-mensaje';

export const dynamic = 'force-dynamic';

/**
 * REQ-11343: el gestor (solo ADMIN, cuenta como OK del PO) cancela en Tangol una reserva confirmada.
 * Con `TANGOL_RESERVA_AUTO_ENABLED` apagada responde 404 sin llamar a Tangol (REQ-10566). No reembolsa: eso va aparte.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    const env = process.env as Record<string, string | undefined>;
    if (env.TANGOL_RESERVA_AUTO_ENABLED !== 'true') return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (!(await requireAdmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const row = await getPrisma().tripRequest.findUnique({ where: { id: (await params).id }, select: { ref: true } });
    if (!row) return NextResponse.json({ error: 'not_found', message: 'La solicitud no existe.' }, { status: 404 });
    const r = await cancelTangolBooking(row.ref, await tangolCancelDepsFromEnv(env));
    const m = mensajeCancelacion(r);
    return NextResponse.json({ ...r, message: m.texto }, { status: m.http });
}
