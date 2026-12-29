import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPrisma } from '@/lib/prisma';
import { proveedoresDeps, proveedoresEncendido, tarifaDeps } from '@/proveedores/deps';
import { planGmail, registrarGmail } from '@/proveedores/gmail';
import { createGmailLecturaRepo, dbDePrisma } from '@/proveedores/repository';
import { revisarTarifa } from '@/proveedores/tarifa';
import { cronAutorizado } from '@/ops/lib/cron-auth';

export const dynamic = 'force-dynamic';

const texto = z.string().max(200_000);
const lista = z.array(z.string().max(500)).max(200);
// REQ-11299: lo que manda el script de GitHub Actions (src/scripts/gmail-proveedores.ts), validado antes de escribir.
const Cuerpo = z.discriminatedUnion('accion', [
    z.object({ accion: z.literal('plan'), hoy: z.string().datetime() }),
    z.object({ accion: z.literal('registrados'), ids: z.array(z.string().max(1000)).max(500) }),
    z.object({
        accion: z.literal('registrar'),
        mensaje: z.object({
            messageId: z.string().min(1).max(1000), fecha: z.string().datetime(), de: z.string().max(500), para: lista, cc: lista,
            asunto: z.string().max(2000), texto, encabezados: z.record(z.string(), z.string().max(20_000)), enviadoPorNosotros: z.boolean(),
            adjuntos: z.array(z.object({ nombre: z.string().max(500), tipo: z.string().max(200), base64: z.string().max(25_000_000) })).max(20),
        }),
    }),
]);

/**
 * REQ-11299: la lectura de Gmail de proveedores (REQ-11295) corre en GitHub Actions porque el Worker está en el tope de 128
 * variables. El script lee Gmail y manda aquí lo normalizado; aquí se arma el plan de consultas, se deduplica y cada mensaje
 * entra por `procesarEntrante`, igual que los correos de comercial@ (/api/proveedores/correo). Bearer: MILA_AVISOS_SECRET
 * (ya está en GitHub y en el Worker, como /api/proveedores/borradores/aprobar) o CRON_SECRET.
 */
export async function POST(request: Request) {
    const auth = request.headers.get('authorization');
    if (!cronAutorizado(auth, process.env.MILA_AVISOS_SECRET) && !cronAutorizado(auth, process.env.CRON_SECRET)) // REQ-11024
    {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const env = process.env as Record<string, string | undefined>;
    if (!proveedoresEncendido(env)) return NextResponse.json({ success: true, skipped: 'proveedores_off' });
    const parsed = Cuerpo.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
    const c = parsed.data;
    const { repo, subir, avisarPO, traducir } = proveedoresDeps(env);
    const lectura = createGmailLecturaRepo(dbDePrisma(getPrisma() as never));
    if (c.accion === 'plan') return NextResponse.json({ success: true, proveedores: await planGmail({ repo, lectura, hoy: c.hoy }) });
    if (c.accion === 'registrados') return NextResponse.json({ success: true, ids: await lectura.idsRegistrados(c.ids) });
    const hoy = new Date().toISOString();
    const resultado = await registrarGmail(c.mensaje, { repo, subir, traducir /* REQ-12268 */, log: console.log, tarifa: (p, msg) => revisarTarifa(p, msg, tarifaDeps(env, hoy)), avisarPO }); // REQ-1672, REQ-10811
    return NextResponse.json({ success: true, resultado });
}
