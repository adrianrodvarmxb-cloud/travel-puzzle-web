// REQ-11207 (PO, 10-12-2026 18:45 CDMX: «excepto reembolso, eso me pide OK primero»): el PO aprueba desde el gestor, con su
// sesión de ADMIN, la cancelación con reembolso que Mila dejó pendiente (`reembolso_po`). GET = vista previa con el % y el
// monto que marca la política del proveedor; POST = ejecuta (Stripe + correos). Tras AGENTE_GESTION_ON, como la ruta del agente.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/trips/deps';
import { gestionEncendida } from '@/agente/lib/cliente';
import { gestionarSolicitud } from '@/agente/gestion-deps';

export const dynamic = 'force-dynamic';
const sinCache = { headers: { 'cache-control': 'no-store' } };
const PEDIDO = { accion: 'cancelar' as const, retencionOfrecida: true, poAprobado: true, poNota: 'gestor (ADMIN)' };

async function correr(params: Promise<{ id: string }>, soloPlan: boolean) {
    if (!gestionEncendida(process.env as Record<string, string | undefined>)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (!(await requireAdmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    try {
        const out = await gestionarSolicitud({ id: (await params).id }, PEDIDO, 'admin', { soloPlan });
        if (out.tipo === 'sin_solicitud') return NextResponse.json({ error: 'not_found', message: 'La solicitud no existe.' }, { status: 404 });
        if (out.tipo === 'plan') return NextResponse.json(out.plan, sinCache);
        if (out.tipo === 'hecho') return NextResponse.json(out.res, { status: out.res.ok ? 200 : 502, ...sinCache });
        return NextResponse.json({ error: 'invalid' }, { status: 400 });
    } catch (e) {
        console.error('[admin] reembolso:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable', message: 'No se pudo leer la solicitud. Intenta de nuevo.' }, { status: 503 });
    }
}

// REQ-11207
export const GET = (_req: Request, { params }: { params: Promise<{ id: string }> }) => correr(params, true);
export const POST = (_req: Request, { params }: { params: Promise<{ id: string }> }) => correr(params, false);
