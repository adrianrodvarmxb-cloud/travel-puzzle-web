// REQ-11207 → REQ-11213 (PO, 11-12-2026 00:05 CDMX: «no se devuelve dinero de reembolso hasta que el proveedor lo devuelva, y
// solo lo que devuelva»): el PO reembolsa al cliente, con su sesión de ADMIN, solo el monto que el proveedor ya devolvió
// (anotado en /api/admin/solicitudes/[id]/proveedor). GET = vista previa (etapa, liquidación y monto); POST = reembolsa.
// Tras AGENTE_GESTION_ON, como la ruta del agente.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/trips/deps';
import { gestionEncendida } from '@/agente/lib/cliente';
import { verDinero, reembolsarDevuelto } from '@/agente/devolucion-deps';

export const dynamic = 'force-dynamic';
const sinCache = { headers: { 'cache-control': 'no-store' } };

async function correr(params: Promise<{ id: string }>, ejecutar: boolean, req?: Request) {
    if (!gestionEncendida(process.env as Record<string, string | undefined>)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (!(await requireAdmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    try {
        const id = (await params).id;
        if (!ejecutar) {
            const v = await verDinero(id);
            return v ? NextResponse.json(v, sinCache) : NextResponse.json({ error: 'not_found', message: 'La solicitud no existe.' }, { status: 404 });
        }
        // REQ-11404: casilla explícita del PO; cualquier cosa que no sea `true` (o sin cuerpo) = regla general.
        const body = req ? ((await req.json().catch(() => null)) as { totalEnPlazo?: unknown } | null) : null;
        const out = await reembolsarDevuelto(id, { totalEnPlazo: body?.totalEnPlazo === true });
        if (!out) return NextResponse.json({ error: 'not_found', message: 'La solicitud no existe.' }, { status: 404 });
        if (out.ok) return NextResponse.json(out, sinCache);
        return NextResponse.json(out, { status: out.code === 'stripe_error' ? 502 : 409, ...sinCache });
    } catch (e) {
        console.error('[admin] reembolso:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable', message: 'No se pudo leer la solicitud. Intenta de nuevo.' }, { status: 503 });
    }
}

// REQ-11213
export const GET = (_req: Request, { params }: { params: Promise<{ id: string }> }) => correr(params, false);
export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) => correr(params, true, req); // REQ-11404
