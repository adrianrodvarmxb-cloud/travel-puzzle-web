// REQ-11192 / REQ-11193: Mila ejecuta el cambio de fecha o la cancelación que pidió el titular, según la política del
// proveedor. Misma puerta que el resto de la ventana del agente; además AGENTE_GESTION_ON (apagada responde 404).
// El titular se verifica igual que en /cliente: el teléfono lo pone el sistema de Mila (nunca Claude), o folio + correo.
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { gestionEncendida, dineroEncendido, verificarTitular, type SolicitudCliente } from '@/agente/lib/cliente';
import { decidirGestion, type PagoGestion, type ReservaApi } from '@/agente/lib/gestion';
import { ejecutarGestion, type GestionDeps } from '@/agente/gestion';
import { cancellationSchema } from '@/trips/schemas/trip';
import { puerta, sinCache } from '../respuesta';
import { autorizado } from '@/agente/lib/catalogo';

export const dynamic = 'force-dynamic';

const body = z.object({
    folio: z.string().min(3).max(40),
    telefono: z.string().max(20).optional(),
    correo: z.string().max(200).optional(),
    accion: z.enum(['cambiar_fecha', 'cancelar']),
    nuevaFecha: z.string().max(10).optional(),
    nuevaHora: z.string().max(5).optional(),
    retencionOfrecida: z.boolean().optional(),
    aceptaSinReembolso: z.boolean().optional(),
    poAprobado: z.boolean().optional(),
    poNota: z.string().min(3).max(300).optional(),
}).refine((b) => !b.poAprobado || !!b.poNota, { message: 'poNota es obligatoria con poAprobado' });

export async function POST(req: NextRequest) {
    const no = puerta(req); if (no) return no;
    const env = process.env as Record<string, string | undefined>;
    if (!gestionEncendida(env)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'invalid' }, { status: 400, ...sinCache });
    const b = parsed.data;
    // REQ-11193 (PO: «excepto reembolso, eso me pide OK primero»): el OK de un reembolso no lo puede dar quien llama con la
    // llave del agente. Exige además la llave del PO (secreto AGENTE_PO_TOKEN, en «x-po-autorizacion: Bearer …»); sin ella, 403.
    if (b.poAprobado && !autorizado(req.headers.get('x-po-autorizacion'), env.AGENTE_PO_TOKEN)) {
        return NextResponse.json({ error: 'po_requerido' }, { status: 403, ...sinCache });
    }
    try {
        const [{ getPrisma, getD1 }, { createStripeClient }, { sendEmail }] = await Promise.all([
            import('@/lib/prisma'), import('@/payments/stripe-client'), import('@/notifications/resend'),
        ]);
        const prisma = getPrisma();
        const r = await prisma.tripRequest.findUnique({ where: { ref: b.folio.trim().toUpperCase() } });
        if (!r) return NextResponse.json({ ok: false, pide: 'folio_y_correo' }, sinCache);
        const v = verificarTitular({ telefono: b.telefono, folio: b.folio, correo: b.correo }, [r as unknown as SolicitudCliente]);
        if (!v.ok) return NextResponse.json(v, sinCache);

        // Si la base falla aquí, no se decide sin la política ni sin saber si hay reserva por API: 503 (lo atrapa el catch).
        const trip = await prisma.trip.findUnique({ where: { id: r.tripId }, select: { cancellation: true, agency: { select: { email: true } } } });
        const pol = cancellationSchema.safeParse(trip?.cancellation);
        const pagos = (await prisma.payment.findMany({ where: { requestId: r.id }, select: { id: true, status: true, amountCentavos: true, paymentIntent: true, stripeSessionId: true } })) as PagoGestion[];
        const d1 = (() => { try { return getD1(); } catch { return null; } })() as unknown as { prepare(q: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null> } } } | null;
        if (!d1) throw new Error('sin D1 para revisar reservas por API');
        const reservaApi = await d1.prepare('SELECT provider, status FROM "OctoBooking" WHERE "requestId" = ? ORDER BY "createdAt" DESC LIMIT 1').bind(r.id).first<ReservaApi>();

        const solicitud = { id: r.id, ref: r.ref, status: r.status, date: r.date, endDate: r.endDate, time: r.time, tripTitle: r.tripTitle };
        const ahora = new Date();
        const plan = decidirGestion({
            accion: b.accion, solicitud, pagos, politica: pol.success ? pol.data : null, reservaApi, ahora,
            nuevaFecha: b.nuevaFecha, nuevaHora: b.nuevaHora, retencionOfrecida: b.retencionOfrecida, aceptaSinReembolso: b.aceptaSinReembolso,
            dinero: dineroEncendido(env), poAprobado: b.poAprobado,
        });
        if (!plan.ok) return NextResponse.json(plan, sinCache);
        if (b.poAprobado && plan.tipo === 'cancelar' && plan.reembolsar.length) console.info(`[gestion] reembolso con OK del PO ${r.ref}: ${JSON.stringify(b.poNota)}`);

        const stripe = createStripeClient({ secretKey: env.STRIPE_SECRET_KEY ?? '', fetch });
        const send = (m: { to: string; subject: string; html: string; text: string }) =>
            sendEmail({ apiKey: env.RESEND_API_KEY ?? '', fetch }, { ...m, from: env.EMAIL_FROM ?? '', replyTo: env.EMAIL_REPLY_TO });
        const proveedor = trip?.agency?.email?.trim() ?? '';
        const deps: GestionDeps = {
            updateRequest: (id, data) => prisma.tripRequest.update({ where: { id }, data }),
            cancelHold: (pi, key) => stripe.cancelPaymentIntent(pi, key),
            refund: (pi, c, key) => stripe.refundAmount(pi, c, key),
            expireSession: (id) => stripe.expireCheckoutSession(id),
            markPayment: async (id, from, to) => (await prisma.payment.updateMany({ where: { id, status: from }, data: { status: to } })).count > 0,
            sendCustomer: send,
            sendTeam: (m) => send({ ...m, to: env.EMAIL_REPLY_TO ?? 'info@travelpuzzle.com.mx' }),
            sendProvider: async (m) => { if (proveedor) await send({ ...m, to: proveedor }); },
        };
        const res = await ejecutarGestion(plan, solicitud, { email: r.email, firstName: r.firstName, notes: r.notes }, ahora, deps);
        return NextResponse.json(res, { status: res.ok ? 200 : 502, ...sinCache });
    } catch (e) {
        console.error('[agente] gestion:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}
