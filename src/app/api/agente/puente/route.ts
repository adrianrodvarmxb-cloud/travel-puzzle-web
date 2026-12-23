// REQ-3432, plan REQ-10864: a dónde reenvía Mila el mensaje del cliente a su proveedor. Solo para Mila (llave del agente),
// detrás de AGENTE_CLIENTES_ON y de PUENTE_PROVEEDOR_ON (apagada). El teléfono del proveedor nunca va al cliente.
import { NextRequest, NextResponse } from 'next/server';
import { clientesEncendido } from '@/agente/lib/cliente';
import { PUENTE_PROVEEDOR_ON } from '@/agente/lib/puente-proveedor';
import { puerta, sinCache } from '../respuesta';

export const dynamic = 'force-dynamic';

const huella = (t: string) => [...t].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381).toString(36);
const puertaPuente = (req: NextRequest) => puerta(req) ?? (!PUENTE_PROVEEDOR_ON || !clientesEncendido(process.env as Record<string, string | undefined>) ? NextResponse.json({ error: 'not_found' }, { status: 404 }) : null);

// REQ-10864: lecturas por llave primaria (sin la extensión de proveedores: D1 sin ANALYZE, REQ-11454).
async function depsPuente() {
    const { getPrisma } = await import('@/lib/prisma');
    const prisma = getPrisma({ todosLosProveedores: true });
    return {
        solicitudes: (f: string) => prisma.tripRequest.findMany({ where: { ref: f }, select: { id: true, ref: true, tripTitle: true, kind: true, status: true, date: true, endDate: true, optionName: true, adults: true, children: true, infants: true, email: true, phone: true, tripId: true, time: true } }),
        tour: async (id: string) => {
            const t = await prisma.tour.findUnique({ where: { id }, select: { providerId: true, providerPhone: true, durationMinutes: true, city: { select: { slug: true } }, country: { select: { iso2: true } } } });
            return t ? { providerId: t.providerId, providerPhone: t.providerPhone, durationMinutes: t.durationMinutes, pais: t.country?.iso2 ?? null, ciudad: t.city?.slug?.replace(/-/g, ' ') ?? null } : null;
        },
        trip: (id: string) => prisma.trip.findUnique({ where: { id }, select: { agencyId: true } }),
        ahora: new Date(),
        // REQ-12276
        reservaFreetour: (ref: string) => prisma.freetourBooking.findUnique({ where: { refNumber: ref }, select: { email: true, phone: true, status: true, eventUtcDate: true } }),
    };
}

export async function GET(req: NextRequest) {
    const no = puertaPuente(req); if (no) return no;
    const sp = req.nextUrl.searchParams;
    const folio = (sp.get('folio') ?? '').slice(0, 40);
    if (!folio.trim()) return NextResponse.json({ error: 'folio' }, { status: 400 });
    try {
        const r = await (await import('@/agente/puente')).contactoPuente({ folio, telefono: (sp.get('telefono') ?? '').slice(0, 20) || undefined, correo: (sp.get('correo') ?? '').slice(0, 200) || undefined }, await depsPuente());
        return NextResponse.json(r, sinCache);
    } catch (e) {
        console.error('[agente] puente:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}

// REQ-10864 (G3): proveedor sin WhatsApp → Mila le escribe por correo desde comercial@ con copia a Adri y Claudia (INC-039).
export async function POST(req: NextRequest) {
    const no = puertaPuente(req); if (no) return no;
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const s = (k: string, n: number) => (typeof b?.[k] === 'string' ? (b[k] as string).slice(0, n) : '');
    const folio = s('folio', 40), texto = s('texto', 1500).trim();
    if (!folio.trim() || !texto) return NextResponse.json({ error: 'folio_y_texto' }, { status: 400 });
    try {
        const env = process.env as Record<string, string | undefined>;
        const [{ enviarCorreoPuente }, { enviarComoMila, baseDeD1 }, { sendEmail }, { MILA_CORREO, MILA_REMITENTE }, { getD1 }] = await Promise.all([
            import('@/agente/puente'), import('@/notifications/mila-envio'), import('@/notifications/resend'), import('@/notifications/lib/remitente-mila'), import('@/lib/prisma')]);
        const lang = s('lang', 2) === 'en' ? 'en' : 'es';
        const r = await enviarCorreoPuente({ folio, telefono: s('telefono', 20) || undefined, correo: s('correo', 200) || undefined, nombre: s('nombre', 80), texto, lang }, {
            ...(await depsPuente()),
            conversar: async (ref, t) => (await import('@/agente/conversacion-deps')).conversacionDeps(env).enviar(ref, t), // REQ-12276
            enviar: (c) => enviarComoMila(c, { db: baseDeD1(getD1() as never), ahora: new Date().toISOString(), idioma: lang,
                enviar: (m) => sendEmail({ apiKey: env.RESEND_API_KEY ?? '', fetch }, { ...m, to: m.to[0], html: m.html ?? '', from: MILA_REMITENTE, replyTo: MILA_CORREO, idempotencyKey: `puente-${folio}-${huella(texto)}` /* un reintento del mismo mensaje no duplica */ }) }),
        });
        return NextResponse.json(r, sinCache);
    } catch (e) {
        console.error('[agente] puente (correo):', (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}
