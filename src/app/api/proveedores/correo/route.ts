import { NextResponse } from 'next/server';
import { fechaRecibida } from '@/proveedores/lib/fecha-recibida';
import PostalMime from 'postal-mime';
import { proveedoresDeps, proveedoresEncendido } from '@/proveedores/deps';
import { procesarEntrante } from '@/proveedores/entrante';
import { revisarTarifa } from '@/proveedores/tarifa';
import { tarifaDeps } from '@/proveedores/deps';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { procesarRespuestaCorreo } from '@/reservas-proveedor/responder';
import { responderDeps } from '@/reservas-proveedor/deps';
import { tipoEntrante, autenticacionFallida, encabezadosDe } from '@/proveedores/lib/clasificar';
import { referenciasDe } from '@/proveedores/lib/boletin';
import { esDeCasaOProveedor } from '@/proveedores/lib/identificar';
import { CORREO_CLIENTE_ON } from '@/contact/lib/correo-cliente';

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
    const { repo, subir, avisarPO, expedientes, traducir } = proveedoresDeps(env); // REQ-11296
    // REQ-12277: el viajero contesta el correo de su reserva → entra a la conversación con su guía.
    const h = Object.fromEntries((m.headers ?? []).map((x) => [x.key, x.value]));
    if (!autenticacionFallida(h) && tipoEntrante({ de: m.from?.address ?? '', asunto: m.subject ?? '', encabezados: h }) === 'persona') {
        try {
            const [{ viajeroPorCorreo }, { conversacionDeps }] = await Promise.all([import('@/agente/conversacion'), import('@/agente/conversacion-deps')]);
            const r = await viajeroPorCorreo({ de: m.from?.address ?? '', asunto: m.subject ?? '', texto: m.text ?? '' }, conversacionDeps(env));
            if (r.estado === 'enviado') return NextResponse.json({ success: true, guia: r.ref });
        } catch (e) {
            console.error('[conversaciones]', (e as Error).message);
        }
    }
    // REQ-11697: si escribe un cliente del formulario, Mila le contesta en el hilo y no pasa a proveedores.
    if (CORREO_CLIENTE_ON) {
        const encabezados = encabezadosDe(m.headers);
        const c = { de: m.from?.address ?? '', asunto: m.subject ?? '', encabezados };
        try {
            const [{ atenderCorreoCliente }, { correoClienteDeps }] = await Promise.all([import('@/contact/correo-cliente'), import('@/contact/correo-cliente-deps')]);
            const r = await atenderCorreoCliente({ ...c, texto: m.text ?? '', messageId: m.messageId ?? '', referencias: referenciasDe(encabezados),
                tipo: tipoEntrante(c), autenticacionFallida: autenticacionFallida(encabezados) }, { ...(await correoClienteDeps(env, avisarPO)),
                esDeCasaOProveedor: async (de) => esDeCasaOProveedor(de, await repo.todos()) }); // REQ-12255
            if (r.estado !== 'no_es_lead' && r.estado !== 'apagado') return NextResponse.json({ success: true, cliente: r.estado });
        } catch (e) {
            console.error('[correo-cliente]', (e as Error).message);
        }
    }
    const r = await procesarEntrante({
        messageId: m.messageId ?? `sin-id-${Date.now()}`,
        fecha: fechaRecibida(m.date), // REQ-12468
        de: m.from?.address ?? '',
        para: direcciones(m.to),
        cc: direcciones(m.cc),
        asunto: m.subject ?? '',
        encabezados: encabezadosDe(m.headers), // REQ-1565, REQ-12255
        texto: m.text ?? '',
        adjuntos: (m.attachments ?? []).map((a) => ({
            nombre: a.filename ?? 'adjunto',
            tipo: a.mimeType ?? 'application/octet-stream',
            contenido: typeof a.content === 'string' ? new TextEncoder().encode(a.content) : new Uint8Array(a.content),
        })),
    }, { repo, subir, traducir /* REQ-12268 */, log: console.log, tarifa: (p, msg) => revisarTarifa(p, msg, tarifaDeps(env)), avisarPO,
        reserva: (msg) => procesarRespuestaCorreo(msg, responderDeps(env)), anotar: expedientes?.anotar }); // REQ-1672, REQ-10811, REQ-11266, REQ-11296
    return NextResponse.json({ success: true, ...r });
}
