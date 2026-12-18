import { NextRequest, NextResponse } from 'next/server';
import { cartFlags } from '@/cart/lib/flags';
import { tripUrl } from '@/cart/lib/links';
import { zFTBookingDTO } from '@/lib/api/schemas/FTBooking.Schema';
import { createGatewayClient } from '@/booking/gateway-client';
import { placeBooking, recordBooking, compensateUnrecorded, BookingRejected, type BookingRejectionCode } from '@/booking/service';
import { avisarPO, canalesAvisoPODesdeEntorno } from '@/notifications/aviso-po';
import { sendEmail } from '@/notifications/resend';
import { createBookingRepo } from '@/booking/repository';
import { findEventInfo } from '@/booking/lib/event-info';
import { newManageToken } from '@/booking/lib/token';
import { getPrisma } from '@/lib/prisma';
import { getPreferredLanguage } from '@/lib/utils/cookies';
import { createFreetourApi } from '@/freetour/api';
import { resolveFreetourConfig } from '@/freetour/lib/hosts';
import { eventDetailPath } from '@/freetour/lib/event-path';
import { zFTEventDetail } from '@/lib/api/schemas/FTEvent.Schema';
import { isBookingsEnabled } from '@/booking/lib/flags';
import { isOverlap, parseIdempotencyKey } from '@/booking/lib/overlap';
import { startPayment } from '@/booking/payment';
import { needsCheckout } from '@/booking/lib/after-booking';
import { isRefundPolicyConfirmed } from '@/tours/lib/paid-policy';
import { sendConfirmationFor } from '@/booking/confirmation-send';
import { isAdultContactCheckEnabled } from '@/booking/lib/adult-contact';
import { sessionIdentity } from '@/accounts/booking-session';
import { recordBookingConsent } from '@/marketing/booking-consent';
import { marketingRepo } from '@/marketing/deps';
import { isMarketingConsentEnabled } from '@/legal/lib/marketing-consent';

export const dynamic = 'force-dynamic';

const STATUS: Record<BookingRejectionCode, number> = {
    bookings_disabled: 503,
    paid_not_available: 400,
    children_not_allowed: 400,
    invalid_phone: 400,
    phone_required: 400,
    no_availability: 409,
    already_booked: 409,
    provider_error: 502,
    adult_required: 400,
};

/**
 * Reserva real en Freetour a través de la pasarela de Namecheap.
 * Detrás del interruptor BOOKINGS_ENABLED ("true" para activar).
 */
export async function POST(request: NextRequest) {
    const raw = (await request.json().catch(() => null)) as { idempotencyKey?: unknown; contactIsAdult?: unknown; marketingConsent?: unknown } | null;
    const parsed = zFTBookingDTO.safeParse(raw);
    if (!parsed.success) {
        return NextResponse.json({ error: 'invalid_booking', details: parsed.error.flatten() }, { status: 400 });
    }
    // REQ-11075: con BOOKING_LOGIN_REQUIRED se reserva solo con sesión y con el correo verificado de la sesión.
    const who = await sessionIdentity(parsed.data.customer.email);
    if (!who.ok) return NextResponse.json({ error: 'login_required' }, { status: 401 });
    parsed.data.customer.email = who.email;

    try {
        const ftConfig = resolveFreetourConfig(process.env);
        const freetour = createFreetourApi({ config: ftConfig, fetch });
        const repo = createBookingRepo(getPrisma());
        const { booking, price, fullPrice, isPaid } = await placeBooking({ ...parsed.data, idempotencyKey: parseIdempotencyKey(raw?.idempotencyKey), contactIsAdult: raw?.contactIsAdult === true }, {
            enabled: isBookingsEnabled(process.env.BOOKINGS_ENABLED),
            // REQ-013: sin el texto de reembolso confirmado por Freetour no se cobra.
            paidEnabled: isBookingsEnabled(process.env.PAID_TOURS_ENABLED) && isRefundPolicyConfirmed(),
            // REQ-083: contacto adulto, tras ADULT_CONTACT_CHECK_ENABLED (apagada).
            adultContactRequired: isAdultContactCheckEnabled(process.env.ADULT_CONTACT_CHECK_ENABLED),
            hasActiveBooking: async (eventId, email) => isOverlap(await repo.findByEventAndEmail(eventId, email), { eventId, email }),
            // REQ-3495: /event/{id} en 2.0, /events/{id} en 2.2.
            getEvent: async (id) => zFTEventDetail.parse(((await freetour.get(eventDetailPath(ftConfig.apiVersion, id))) as { data: unknown }).data),
            gateway: createGatewayClient({
                url: process.env.GATEWAY_URL ?? '',
                secret: process.env.GATEWAY_SECRET ?? '',
                fetch,
            }),
        });
        const record = await recordBooking(
            { booking, request: parsed.data, price },
            {
                getEventInfo: async (tourId, eventId) => findEventInfo(await freetour.get(`/tours/${tourId}/events`), eventId),
                save: (r) => repo.save(r),
                newToken: newManageToken,
                now: new Date(),
            }
        );
        // REQ-11535 (dishonest-code HIGH-001): sin registro no hay correo, enlace ni pago: nunca se responde «confirmada».
        if (!record) {
            const gw = createGatewayClient({ url: process.env.GATEWAY_URL ?? '', secret: process.env.GATEWAY_SECRET ?? '', fetch });
            const r = await compensateUnrecorded({ booking, request: parsed.data }, {
                cancel: (ref) => gw.cancelBooking(ref),
                avisar: (asunto, texto) => avisarPO({ asunto, texto }, canalesAvisoPODesdeEntorno(process.env, { fetch, sendEmail, log: console.log })),
            });
            const message = r === 'cancelled'
                ? 'No pudimos registrar tu reserva y la anulamos: no se te cobró nada. Inténtalo de nuevo en unos minutos.'
                : 'Tu lugar quedó apartado, pero no pudimos registrarlo. No se te cobró nada; te escribimos en breve para confirmarlo.';
            return NextResponse.json({ error: 'record_failed', message }, { status: 503 });
        }
        // REQ-11202: casilla opcional de recomendaciones (MARKETING_CONSENT_ENABLED); se guarda con fecha, versión y método.
        if (record) await recordBookingConsent(raw?.marketingConsent, who.email, { enabled: isMarketingConsentEnabled(process.env.MARKETING_CONSENT_ENABLED), repo: marketingRepo(), now: new Date() });
        if (record && needsCheckout({ isPaid, payNow: price })) {
            // REQ-011: tour de pago → checkout de Freetour; la confirmación sale al quedar pagado (REQ-012).
            const gw = createGatewayClient({ url: process.env.GATEWAY_URL ?? '', secret: process.env.GATEWAY_SECRET ?? '', fetch });
            const paymentUrl = await startPayment(record, {
                createPayment: (p) => gw.createPayment(p),
                savePayment: (ref, p) => repo.savePayment(ref, { ...p, fullPrice }),
                siteUrl: process.env.SITE_URL ?? '',
            });
            return NextResponse.json({ success: true, booking, manageToken: record.manageToken, paymentUrl });
        }
        if (record) {
            const lang = (await getPreferredLanguage()) === 'es' ? 'es' : 'en';
            // REQ-938 (D7): pago a la llegada → sin checkout; la confirmación sale ya, como tour de pago.
            if (isPaid) await repo.markArrival(record.refNumber, fullPrice).catch((e: unknown) => console.error('[reservas] no se guardó el pago a la llegada', (e as Error)?.message));
            await sendConfirmationFor(isPaid ? ({ ...record, fullPrice, paymentStatus: 'arrival' } as typeof record) : record, lang);
        }
        // REQ-182: la pantalla de confirmación enlaza al carrito solo con la bandera encendida.
        const trip = tripUrl({ site: '', token: record?.manageToken, enabled: cartFlags(process.env as Record<string, string | undefined>).enabled, status: record?.status ?? '' });
        return NextResponse.json({ success: true, booking, manageToken: record?.manageToken ?? null, tripUrl: trip });
    } catch (error) {
        if (error instanceof BookingRejected) {
            return NextResponse.json({ error: error.code, message: error.message }, { status: STATUS[error.code] });
        }
        console.error('[reservas] error inesperado:', error instanceof Error ? error.message : error);
        return NextResponse.json({ error: 'provider_error', message: 'No pudimos confirmar tu reserva en este momento.' }, { status: 502 });
    }
}
