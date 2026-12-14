import { NextResponse } from 'next/server';
import PostalMime from 'postal-mime';
import { proveedoresDeps, proveedoresEncendido } from '@/proveedores/deps';
import { procesarEntrante } from '@/proveedores/entrante';
import { revisarTarifa } from '@/proveedores/tarifa';
import { tarifaDeps } from '@/proveedores/deps';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { procesarRespuestaCorreo } from '@/reservas-proveedor/responder';
import { responderDeps } from '@/reservas-proveedor/deps';

export const dynamic = 'force-dynamic';

const direcciones = (xs?: { address?: string }[]) => (xs ?? []).map((x) => x.address ?? '').filter(Boolean);

/** REQ-1291, REQ-1296: el Worker reenvía aquí cada copia de los correos de comercial@ (correo crudo en el cuerpo). */
export async function POST(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) // REQ-11024
    {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const env = process.env as Record<string, string | undefined>;
    if (!proveedoresEncendido(env)) return NextResponse.json({ success: true, skipped: 'proveedores_off' });
    const m = await PostalMime.parse(await request.arrayBuffer());
    const { repo, subir, avisarPO, expedientes } = proveedoresDeps(env); // REQ-11296
    const r = await procesarEntrante({
        messageId: m.messageId ?? `sin-id-${Date.now()}`,
        fecha: m.date ? new Date(m.date).toISOString() : new Date().toISOString(),
        de: m.from?.address ?? '',
        para: direcciones(m.to),
        cc: direcciones(m.cc),
        asunto: m.subject ?? '',
        encabezados: Object.fromEntries((m.headers ?? []).map((h) => [h.key, h.value])), // REQ-1565
        texto: m.text ?? '',
        adjuntos: (m.attachments ?? []).map((a) => ({
            nombre: a.filename ?? 'adjunto',
            tipo: a.mimeType ?? 'application/octet-stream',
            contenido: typeof a.content === 'string' ? new TextEncoder().encode(a.content) : new Uint8Array(a.content),
        })),
    }, { repo, subir, log: console.log, tarifa: (p, msg) => revisarTarifa(p, msg, tarifaDeps(env)), avisarPO,
        reserva: (msg) => procesarRespuestaCorreo(msg, responderDeps(env)), anotar: expedientes?.anotar }); // REQ-1672, REQ-10811, REQ-11266, REQ-11296
    return NextResponse.json({ success: true, ...r });
}
