import { NextResponse } from 'next/server';
import { z } from 'zod';
import { borradoresEncendido, proveedoresDeps, proveedoresEncendido } from '@/proveedores/deps';
import { aprobarPorWhatsApp } from '@/proveedores/borradores';
import { REMITENTE } from '@/proveedores/lib/correo';
import { modoBorradores } from '@/proveedores/lib/borradores';
import { cronAutorizado } from '@/ops/lib/cron-auth';

export const dynamic = 'force-dynamic';

/**
 * REQ-11156: «sí B-…» / «no B-…» que Adri le contesta a Mila por WhatsApp. Lo llama el puente de Mila (zoefel-mila) con
 * el mismo secreto compartido del puente de avisos (MILA_AVISOS_SECRET, ya cargado en los dos lados). Solo con
 * PROVEEDORES_BORRADORES_MODO = "whatsapp"; en cualquier otro modo no hace nada.
 */
export async function POST(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.MILA_AVISOS_SECRET)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const env = process.env as Record<string, string | undefined>;
    if (!proveedoresEncendido(env) || !borradoresEncendido(env) || modoBorradores(env) !== 'whatsapp')
        return NextResponse.json({ ok: false, respuesta: 'La aprobación por WhatsApp está apagada; usa el panel de borradores.' });
    const parsed = z.object({ texto: z.string().max(200) }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ ok: false, respuesta: 'Datos inválidos' }, { status: 400 });
    const { borradores, enviar, avisarPO, expedientes, guardarHilo } = proveedoresDeps(env); // REQ-11296, REQ-11291
    const r = await aprobarPorWhatsApp(parsed.data.texto, { repo: borradores, enviar, hoy: new Date().toISOString(), siteUrl: env.SITE_URL ?? '', avisarPO, log: console.log, modo: 'whatsapp', anotar: expedientes?.anotar, guardarHilo, expediente: expedientes?.expediente /* REQ-11302: sin R2, bloquea */ }, REMITENTE);
    return NextResponse.json(r);
}
