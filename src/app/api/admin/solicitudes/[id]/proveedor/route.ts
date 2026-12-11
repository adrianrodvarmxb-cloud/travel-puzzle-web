// REQ-11212: el PO anota, con su sesión de ADMIN, qué pasa con el dinero del lado del proveedor: ya le pagó, pidió la
// devolución, el proveedor devolvió $X (o nada). Con eso Mila ve la etapa y el reembolso sale solo por lo devuelto (REQ-11213).
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/trips/deps';
import { gestionEncendida } from '@/agente/lib/cliente';
import { marcarProveedor } from '@/agente/devolucion-deps';

export const dynamic = 'force-dynamic';
const sinCache = { headers: { 'cache-control': 'no-store' } };
const nota = z.string().max(500).optional();
const cuerpo = z.discriminatedUnion('accion', [
    z.object({ accion: z.enum(['pagado', 'sin_pagar', 'devolucion_pedida', 'sin_devolucion']), nota }),
    z.object({ accion: z.literal('devuelto'), montoMXN: z.number().positive().max(10_000_000), nota }),
]);

// REQ-11212
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    if (!gestionEncendida(process.env as Record<string, string | undefined>)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (!(await requireAdmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const p = cuerpo.safeParse(await req.json().catch(() => null));
    if (!p.success) return NextResponse.json({ error: 'invalid', message: 'Datos incompletos.' }, { status: 400 });
    const a = p.data.accion === 'devuelto'
        ? { accion: 'devuelto' as const, centavos: Math.round(p.data.montoMXN * 100), nota: p.data.nota }
        : { accion: p.data.accion, nota: p.data.nota };
    try {
        const out = await marcarProveedor((await params).id, a);
        if (!out) return NextResponse.json({ error: 'not_found', message: 'La solicitud no existe.' }, { status: 404 });
        if (!out.ok) return NextResponse.json({ error: 'invalid', message: out.motivo }, { status: 400 });
        return NextResponse.json(out, sinCache);
    } catch (e) {
        console.error('[admin] proveedor:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable', message: 'No se pudo guardar. Intenta de nuevo.' }, { status: 503 });
    }
}
