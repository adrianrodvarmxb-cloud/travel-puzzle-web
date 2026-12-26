import { NextResponse } from 'next/server';
import { z } from 'zod';
import { borradoresEncendido, proveedoresDeps, proveedoresEncendido } from '@/proveedores/deps';
import { aprobarPorWhatsApp } from '@/proveedores/borradores';
import { REMITENTE } from '@/proveedores/lib/correo';
import { modoBorradores } from '@/proveedores/lib/borradores';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { leerComandoEstado } from '@/proveedores/lib/estado'; // REQ-11289
import { estadoPorWhatsApp } from '@/proveedores/estado'; // REQ-11289
import { leerComandoDecision } from '@/proveedores/lib/decision-po'; // REQ-11593
import { decidirPorWhatsApp } from '@/proveedores/decision-po'; // REQ-11593
import { leerComandoTipo } from '@/proveedores/lib/decision-tipo'; // REQ-11594
import { categoriasDeMapeo, decidirTipoPorWhatsApp } from '@/proveedores/decision-tipo'; // REQ-11594
import { getPrisma } from '@/lib/prisma';
import { dbDePrisma } from '@/proveedores/repository';

export const dynamic = 'force-dynamic';

/**
 * REQ-11156: «sí B-…» / «no B-…» que Adri le contesta a Mila por WhatsApp. Lo llama el puente de Mila (zoefel-mila) con
 * el mismo secreto compartido del puente de avisos (MILA_AVISOS_SECRET, ya cargado en los dos lados). Solo con
 * PROVEEDORES_BORRADORES_MODO = "whatsapp"; en cualquier otro modo no hace nada.
 * REQ-11289: también contesta «estado <proveedor>» (solo lectura) por esta misma ruta, con la misma firma: Mila no necesita
 * otra URL ni otra variable (el Worker está en el tope de 128). Basta PROVEEDORES_MILA_ON; no depende del modo de borradores.
 */
export async function POST(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.MILA_AVISOS_SECRET)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const env = process.env as Record<string, string | undefined>;
    const parsed = z.object({ texto: z.string().max(200) }).safeParse(await request.json().catch(() => null));
    // REQ-11289: «estado <proveedor>» antes del candado de modo (es solo lectura).
    if (parsed.success && leerComandoEstado(parsed.data.texto)) {
        if (!proveedoresEncendido(env)) return NextResponse.json({ ok: false, respuesta: 'El seguimiento de proveedores está apagado en el sitio.' });
        const { repo, borradores, traducir } = proveedoresDeps(env);
        return NextResponse.json(await estadoPorWhatsApp(parsed.data.texto, { repo, borradores: borradoresEncendido(env) ? borradores : undefined, hoy: new Date().toISOString(), traducir }));
    }
    // REQ-11594: categoría de un tipo nuevo (regla REQ-10698), tocada en la lista del aviso. No depende de las banderas de proveedores.
    if (parsed.success && leerComandoTipo(parsed.data.texto)) {
        const db = dbDePrisma(getPrisma() as never);
        return NextResponse.json(await decidirTipoPorWhatsApp(parsed.data.texto, { db, categorias: categoriasDeMapeo, ahora: new Date().toISOString() }));
    }
    // REQ-11593: decisión tocada en un botón del aviso «<Proveedor> respondió» (cerrar en la ficha o dejarlas abiertas).
    if (parsed.success && leerComandoDecision(parsed.data.texto)) {
        if (!proveedoresEncendido(env)) return NextResponse.json({ ok: false, respuesta: 'El seguimiento de proveedores está apagado en el sitio.' });
        const { repo } = proveedoresDeps(env);
        return NextResponse.json(await decidirPorWhatsApp(parsed.data.texto, { repo, hoy: new Date().toISOString() }));
    }
    if (!proveedoresEncendido(env) || !borradoresEncendido(env) || modoBorradores(env) !== 'whatsapp')
        return NextResponse.json({ ok: false, respuesta: 'La aprobación por WhatsApp está apagada; usa el panel de borradores.' });
    if (!parsed.success) return NextResponse.json({ ok: false, respuesta: 'Datos inválidos' }, { status: 400 });
    const { borradores, enviar, avisarPO, expedientes, guardarHilo } = proveedoresDeps(env); // REQ-11296, REQ-11291
    const r = await aprobarPorWhatsApp(parsed.data.texto, { repo: borradores, enviar, hoy: new Date().toISOString(), siteUrl: env.SITE_URL ?? '', avisarPO, log: console.log, modo: 'whatsapp', anotar: expedientes?.anotar, guardarHilo, expediente: expedientes?.expediente /* REQ-11302: sin R2, bloquea */ }, REMITENTE);
    return NextResponse.json(r);
}
