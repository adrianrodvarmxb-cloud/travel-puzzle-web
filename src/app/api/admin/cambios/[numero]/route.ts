import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { requireAdmin } from '@/trips/deps';
import { cambiosDeps, propuestasEncendido } from '@/proveedores/deps';
import { autorizarCambio, cerrarCambio, ligarCambio, revertirCambio } from '@/proveedores/cambios';

export const dynamic = 'force-dynamic';

const cuerpo = z.discriminatedUnion('accion', [
    z.object({ accion: z.enum(['autorizar', 'revertir', 'cargado', 'descartar']) }),
    z.object({ accion: z.literal('ligar'), tripId: z.string().min(1).max(100), optionId: z.string().min(1).max(100) }),
]);

/** REQ-10670, REQ-10684, REQ-10678: botones de un cambio de proveedor sin API. Solo ADMIN; queda en la bitácora quién fue. */
export async function PUT(request: Request, { params }: { params: Promise<{ numero: string }> }) {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const env = process.env as Record<string, string | undefined>;
    if (!propuestasEncendido(env)) return NextResponse.json({ error: 'Los cambios de proveedores están apagados' }, { status: 409 });
    const d = cuerpo.safeParse(await request.json().catch(() => null));
    const numero = Number((await params).numero);
    if (!d.success || !Number.isInteger(numero)) return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
    const s = await auth();
    const quien = s?.user?.name || s?.user?.email || 'Panel';
    const deps = cambiosDeps(env);
    const a = d.data;
    const r = a.accion === 'ligar' ? await ligarCambio(numero, a.tripId, a.optionId, quien, deps)
        : a.accion === 'autorizar' ? await autorizarCambio(numero, quien, deps)
            : a.accion === 'revertir' ? await revertirCambio(numero, quien, deps)
                : await cerrarCambio(numero, a.accion, quien, deps);
    return NextResponse.json(r, { status: r.ok ? 200 : 409 });
}
