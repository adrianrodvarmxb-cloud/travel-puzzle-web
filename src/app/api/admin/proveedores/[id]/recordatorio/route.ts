import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/trips/deps';
import { proveedoresDeps, proveedoresEncendido } from '@/proveedores/deps';
import { fijarRecordatorio } from '@/proveedores/recordatorio';

export const dynamic = 'force-dynamic';

const Cuerpo = z.object({ recordarEl: z.string().max(10).nullable(), motivo: z.string().max(300).optional() });

/**
 * REQ-11286: el PO fija (AAAA-MM-DD) o quita (null) el recordatorio con fecha de un proveedor. Solo ADMIN, como las demás
 * rutas de /api/admin. No envía nada: el día que vence, la revisión diaria deja el borrador en la bandeja para su «sí».
 * Exige la migración 0042 aplicada.
 */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const env = process.env as Record<string, string | undefined>;
    if (!proveedoresEncendido(env)) return NextResponse.json({ error: 'Proveedores apagado' }, { status: 409 });
    const parsed = Cuerpo.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
    const { id } = await params;
    const { repo, recordatorios } = proveedoresDeps(env);
    try {
        const r = await fijarRecordatorio(id, parsed.data, { hoy: new Date().toISOString(), recordatorios, proveedor: async (x) => (await repo.todos()).find((p) => p.id === x) ?? null });
        return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.error }, { status: r.status });
    } catch (e) {
        console.error('[proveedores] recordatorio:', (e as Error).message);
        return NextResponse.json({ error: 'No se pudo guardar (¿falta la migración 0042?)' }, { status: 503 });
    }
}
