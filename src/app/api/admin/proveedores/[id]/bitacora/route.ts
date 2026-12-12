import { NextResponse } from 'next/server';
import { requireAdmin } from '@/trips/deps';
import { proveedoresDeps, proveedoresEncendido } from '@/proveedores/deps';
import { bitacoraDesde } from '@/proveedores/expediente-admin';
import { cronAutorizado } from '@/ops/lib/cron-auth';

export const dynamic = 'force-dynamic';

/**
 * REQ-11296: entrega las entradas de la bitácora de Mila (desde `?desde=` ISO) para que la tarea diaria del Proyecto las
 * pase al expediente y a la bóveda antes de editarlo. Bearer CRON_SECRET (como las rutas cron) o ADMIN.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET) && !(await requireAdmin())) // REQ-11024
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const env = process.env as Record<string, string | undefined>;
    if (!proveedoresEncendido(env)) return NextResponse.json({ error: 'Proveedores apagado' }, { status: 409 });
    const { id: slug } = await params; // REQ-11296: el segmento se llama [id] como el de recordatorio (Next no admite dos nombres en el mismo nivel)
    const r = await bitacoraDesde(slug, new URL(request.url).searchParams.get('desde'), proveedoresDeps(env).expedientes);
    return NextResponse.json(r.json, { status: r.status });
}
