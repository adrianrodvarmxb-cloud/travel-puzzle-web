// REQ-3432, plan REQ-10864: a dónde reenvía Mila el mensaje del cliente a su proveedor. Solo para Mila (llave del agente),
// detrás de AGENTE_CLIENTES_ON y de PUENTE_PROVEEDOR_ON (apagada). El teléfono del proveedor nunca va al cliente.
import { NextRequest, NextResponse } from 'next/server';
import { clientesEncendido } from '@/agente/lib/cliente';
import { PUENTE_PROVEEDOR_ON } from '@/agente/lib/puente-proveedor';
import { puerta, sinCache } from '../respuesta';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    const no = puerta(req); if (no) return no;
    if (!PUENTE_PROVEEDOR_ON || !clientesEncendido(process.env as Record<string, string | undefined>)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const sp = req.nextUrl.searchParams;
    const folio = (sp.get('folio') ?? '').slice(0, 40);
    if (!folio.trim()) return NextResponse.json({ error: 'folio' }, { status: 400 });
    try {
        const { getPrisma } = await import('@/lib/prisma');
        const prisma = getPrisma({ todosLosProveedores: true });
        const { contactoPuente } = await import('@/agente/puente');
        const r = await contactoPuente({ folio, telefono: (sp.get('telefono') ?? '').slice(0, 20) || undefined, correo: (sp.get('correo') ?? '').slice(0, 200) || undefined }, {
            solicitudes: (f) => prisma.tripRequest.findMany({ where: { ref: f }, select: { id: true, ref: true, tripTitle: true, kind: true, status: true, date: true, endDate: true, optionName: true, adults: true, children: true, infants: true, email: true, phone: true, tripId: true, time: true } }),
            tour: async (id) => {
                const t = await prisma.tour.findUnique({ where: { id }, select: { providerId: true, providerPhone: true, durationMinutes: true, city: { select: { slug: true } }, country: { select: { iso2: true } } } });
                return t ? { providerId: t.providerId, providerPhone: t.providerPhone, durationMinutes: t.durationMinutes, pais: t.country?.iso2 ?? null, ciudad: t.city?.slug?.replace(/-/g, " ") ?? null } : null;
            },
            trip: (id) => prisma.trip.findUnique({ where: { id }, select: { agencyId: true } }),
            ahora: new Date(),
        });
        return NextResponse.json(r, sinCache);
    } catch (e) {
        console.error('[agente] puente:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}
