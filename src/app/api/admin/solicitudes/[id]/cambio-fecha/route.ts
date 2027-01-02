import { NextResponse } from 'next/server';
import { z } from 'zod';
import { vigilanciaDepsFromEnv } from '@/acompanamiento/deps';
import { confirmarCambioFecha } from '@/acompanamiento/vigilancia';
import { getPrisma } from '@/lib/prisma';
import { requireAdmin } from '@/trips/deps';

export const dynamic = 'force-dynamic';

/** REQ-12533: el equipo registra la nueva fecha que avisó un proveedor sin API y el viajero recibe el aviso. Solo ADMIN. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const parsed = z.object({ fecha: z.string().date() }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 });
    const q = await getPrisma().tripRequest.findUnique({ where: { id: (await params).id }, select: { ref: true, date: true, status: true, tripTitle: true, firstName: true, email: true, language: true } });
    if (!q || q.status !== 'paid') return NextResponse.json({ error: 'Solo reservas pagadas' }, { status: 409 });
    const resultado = await confirmarCambioFecha({ ...q, tourTitle: q.tripTitle, fecha: q.date, confirmacion: null }, parsed.data.fecha, await vigilanciaDepsFromEnv());
    return NextResponse.json({ ok: true, resultado });
}
