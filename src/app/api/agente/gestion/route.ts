// REQ-11192 / REQ-11193: Mila ejecuta el cambio de fecha o la cancelación que pidió el titular, según la política del
// proveedor. Misma puerta que el resto de la ventana del agente; además AGENTE_GESTION_ON (apagada responde 404).
// El titular se verifica igual que en /cliente: el teléfono lo pone el sistema de Mila (nunca Claude), o folio + correo.
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { gestionEncendida } from '@/agente/lib/cliente';
import { gestionarSolicitud } from '@/agente/gestion-deps';
import { puerta, sinCache } from '../respuesta';
import { autorizado } from '@/agente/lib/catalogo';

export const dynamic = 'force-dynamic';

const body = z.object({
    folio: z.string().min(3).max(40),
    telefono: z.string().max(20).optional(),
    correo: z.string().max(200).optional(),
    accion: z.enum(['cambiar_fecha', 'cancelar']),
    nuevaFecha: z.string().max(10).optional(),
    nuevaHora: z.string().max(5).optional(),
    retencionOfrecida: z.boolean().optional(),
    aceptaSinReembolso: z.boolean().optional(),
    poAprobado: z.boolean().optional(),
    poNota: z.string().min(3).max(300).optional(),
}).refine((b) => !b.poAprobado || !!b.poNota, { message: 'poNota es obligatoria con poAprobado' });

export async function POST(req: NextRequest) {
    const no = puerta(req); if (no) return no;
    const env = process.env as Record<string, string | undefined>;
    if (!gestionEncendida(env)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'invalid' }, { status: 400, ...sinCache });
    const b = parsed.data;
    // REQ-11193 (PO: «excepto reembolso, eso me pide OK primero»): el OK de un reembolso no lo puede dar quien llama con la
    // llave del agente. Exige además la llave del PO (secreto AGENTE_PO_TOKEN, en «x-po-autorizacion: Bearer …»); sin ella, 403.
    if (b.poAprobado && !autorizado(req.headers.get('x-po-autorizacion'), env.AGENTE_PO_TOKEN)) {
        return NextResponse.json({ error: 'po_requerido' }, { status: 403, ...sinCache });
    }
    try {
        // REQ-11207: carga, decide y ejecuta en src/agente/gestion-deps.ts (lo comparte el gestor).
        const out = await gestionarSolicitud({ ref: b.folio }, b, { telefono: b.telefono, folio: b.folio, correo: b.correo });
        if (out.tipo === 'sin_solicitud') return NextResponse.json({ ok: false, pide: 'folio_y_correo' }, sinCache);
        if (out.tipo === 'no_verificado') return NextResponse.json(out.v, sinCache);
        if (out.tipo === 'plan') return NextResponse.json(out.plan, sinCache);
        return NextResponse.json(out.res, { status: out.res.ok ? 200 : 502, ...sinCache });
    } catch (e) {
        console.error('[agente] gestion:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}
