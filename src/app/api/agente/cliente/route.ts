// REQ-11175 (REQ-3356, REQ-3357): reservas y pagos del titular para el servicio de Mila. Detrás de AGENTE_CLIENTES_ON.
import { leerLiquidaciones, type D1Devolucion } from '@/agente/devolucion-store';
import { NextRequest, NextResponse } from 'next/server';
import { clientesEncendido, verificarTitular, mismoTelefono, resumenReserva, datosServicio, type PagoCliente, type SolicitudCliente, type ReservaOperador, type PuntoEncuentro, puntoDeTour } from '@/agente/lib/cliente';
import { puerta, sinCache } from '../respuesta';
import { politicaDeFicha } from '@/agente/lib/estado-proveedor'; // REQ-11835
import { zonasDeViajes, type D1Zonas } from '@/agente/zonas'; // REQ-12341

export const dynamic = 'force-dynamic';

// REQ-11350, REQ-11351, REQ-11353, REQ-11354, REQ-11355 (frente #1206): a la respuesta base se le agrega lo del proveedor
// (solicitud, boletos, política del convenio o del tour) y las reservas de FREETOUR, en src/agente/cliente-extra.ts.
export async function GET(req: NextRequest) {
    const res = await respuestaBase(req);
    if (res.status !== 200) return res;
    try {
        const body = await res.clone().json();
        const sp = req.nextUrl.searchParams;
        const q = { telefono: (sp.get('telefono') ?? '').slice(0, 20) || undefined, folio: (sp.get('folio') ?? '').slice(0, 40) || undefined, correo: (sp.get('correo') ?? '').slice(0, 200) || undefined };
        const { enriquecerCliente, clienteExtraDeps } = await import('@/agente/cliente-extra');
        return NextResponse.json(await enriquecerCliente(body, q, await clienteExtraDeps(process.env as Record<string, string | undefined>)), sinCache);
    } catch (e) {
        console.error('[agente] cliente (extra):', (e as Error).message);
        return res;
    }
}

async function respuestaBase(req: NextRequest) {
    const no = puerta(req); if (no) return no;
    if (!clientesEncendido(process.env as Record<string, string | undefined>)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const sp = req.nextUrl.searchParams;
    const q = { telefono: (sp.get('telefono') ?? '').slice(0, 20) || undefined, folio: (sp.get('folio') ?? '').slice(0, 40) || undefined, correo: (sp.get('correo') ?? '').slice(0, 200) || undefined };
    try {
        const { getPrisma } = await import('@/lib/prisma');
        const prisma = getPrisma();
        const select = { id: true, ref: true, tripTitle: true, kind: true, status: true, date: true, endDate: true, optionName: true, adults: true, children: true, infants: true, email: true, phone: true, tripId: true, time: true, notes: true, minorGuardian: true /* REQ-11411 */ } as const;
        // REQ-12267: por teléfono se busca en todas las solicitudes (solo id y número); un tope previo escondía las antiguas.
        const porTelefono = async (telefono: string) => {
            const todas = await prisma.tripRequest.findMany({ orderBy: { createdAt: 'desc' }, select: { id: true, phone: true } });
            const ids = todas.filter((s: { phone: string }) => mismoTelefono(telefono, s.phone)).slice(0, 90).map((s: { id: string }) => s.id); // 90: límite de parámetros de D1
            return ids.length ? prisma.tripRequest.findMany({ where: { id: { in: ids } }, select }) : [];
        };
        const candidatas: SolicitudCliente[] = q.folio
            ? await prisma.tripRequest.findMany({ where: { ref: q.folio.trim().toUpperCase() }, select })
            : q.telefono ? await porTelefono(q.telefono) : [];
        const v = verificarTitular(q, candidatas);
        if (!v.ok) return NextResponse.json(v, sinCache);
        const pagos = (await prisma.payment.findMany({ where: { requestId: { in: v.ids } } })) as PagoCliente[];
        const ahora = new Date();
        const mias = candidatas.filter((s) => v.ids.includes(s.id));
        // REQ-11181: la política de cancelación de la ficha de cada reserva (la que aceptó al reservar).
        const trips = await prisma.trip.findMany({ where: { id: { in: [...new Set(mias.map((s) => s.tripId).filter((x): x is string => Boolean(x)))] } }, select: { id: true, agencyId: true, cancellation: true, meetingPoints: true, hotelPickup: true } }).catch(() => []);
        const politicaDe = (id?: string) => { const t = trips.find((x: { id: string }) => x.id === id) as { id: string; agencyId: string | null; cancellation: unknown } | undefined; return t ? politicaDeFicha(t.cancellation, { tripId: t.id, agencyId: t.agencyId }) : null; }; // REQ-11835
        // REQ-12341: el plazo se cuenta con la hora del destino.
        const zonas = await (async () => {
            try { const { getD1 } = await import('@/lib/prisma'); return await zonasDeViajes(getD1() as unknown as D1Zonas, mias.map((s) => s.tripId ?? '')); }
            catch (e) { console.error('[agente] zona del destino:', (e as Error).message); return new Map<string, string | null>(); }
        })();
        // REQ-11214: la etapa del dinero del lado del proveedor; si no se puede leer, no se inventa (sin `dinero`).
        const liqs = await (async () => {
            try { const { getD1 } = await import('@/lib/prisma'); return await leerLiquidaciones(getD1() as unknown as D1Devolucion, mias.map((s) => s.id)); }
            catch (e) { console.error('[agente] liquidaciones:', (e as Error).message); return null; }
        })();
        // REQ-11338: número de confirmación del operador (OctoBooking) y punto de encuentro de la ficha; si falla, sin inventar.
        const operador = await (async () => {
            try {
                const { getD1 } = await import('@/lib/prisma');
                const ids = mias.map((s) => s.id);
                if (!ids.length) return new Map<string, ReservaOperador>();
                const r = await (getD1() as unknown as { prepare(q: string): { bind(...v: unknown[]): { all<T>(): Promise<{ results: T[] }> } } })
                    .prepare(`SELECT "requestId", "provider", "status", "supplierReference" FROM "OctoBooking" WHERE "requestId" IN (${ids.map(() => '?').join(', ')}) ORDER BY "createdAt" ASC`)
                    .bind(...ids).all<ReservaOperador & { requestId: string }>();
                return new Map((r.results ?? []).map((x) => [x.requestId, x]));
            } catch (e) { console.error('[agente] reserva del operador:', (e as Error).message); return new Map<string, ReservaOperador>(); }
        })();
        const fichaDe = (id?: string) => trips.find((t: { id: string }) => t.id === id) as { meetingPoints?: unknown; hotelPickup?: boolean } | undefined;
        const sinFicha = [...new Set(mias.map((s) => s.tripId).filter((x): x is string => Boolean(x) && !fichaDe(x)))];
        const tours = sinFicha.length ? await prisma.tour.findMany({ where: { id: { in: sinFicha } }, select: { id: true, meetingPoint: true } }).catch(() => []) : [];
        const puntosDe = (id?: string) => {
            const m = fichaDe(id)?.meetingPoints;
            if (Array.isArray(m) && m.length) return m as PuntoEncuentro[];
            return puntoDeTour(tours.find((t: { id: string }) => t.id === id)?.meetingPoint);
        };
        return NextResponse.json({ ok: true, via: v.via, reservas: mias.map((s) => resumenReserva({ ...s, zona: zonas.get(s.tripId ?? '') }, pagos, ahora, politicaDe(s.tripId), null, liqs ? (liqs.get(s.id) ?? null) : undefined,
            datosServicio(s, operador.get(s.id), puntosDe(s.tripId), Boolean(fichaDe(s.tripId)?.hotelPickup)))) }, sinCache);
    } catch (e) {
        console.error('[agente] cliente:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}
