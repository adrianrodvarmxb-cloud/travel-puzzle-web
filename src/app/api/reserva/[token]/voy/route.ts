import { NextResponse } from 'next/server';
import { registrarVoy } from '@/booking/voy';
import { manageDeps } from '@/booking/manage-deps';
import { getTourSummary } from '@/booking/tour-summary';
import { conversacionDeps } from '@/agente/conversacion-deps';
import { getPrisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const STATUS = { ok: 200, already: 200, invalid: 400, not_due: 409, not_found: 404 } as const;

// REQ-12447: el enlace privado es la prueba de que contesta el cliente.
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const body = await request.json().catch(() => null);
    const prisma = getPrisma();
    try {
        const result = await registrarVoy(token, body, {
            ahora: new Date(),
            reserva: (t) => manageDeps().findByToken(t),
            duracion: async (id) => (id ? (await getTourSummary(prisma, id, 'es'))?.duration ?? null : null),
            marcas: async (refNumber) => new Set((await prisma.freetourBookingEmail.findMany({ where: { refNumber } })).map((m) => m.kind)),
            marcar: async (refNumber, kind) => { await prisma.freetourBookingEmail.upsert({ where: { refNumber_kind: { refNumber, kind } }, create: { refNumber, kind }, update: {} }); },
            enviarGuia: (ref, texto) => conversacionDeps(process.env as Record<string, string | undefined>).enviar(ref, texto),
        });
        return NextResponse.json({ result }, { status: STATUS[result] });
    } catch (e) {
        console.error('[voy]', (e as Error).message);
        return NextResponse.json({ result: 'error' }, { status: 502 });
    }
}
