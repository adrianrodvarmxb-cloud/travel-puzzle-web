import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/prisma';
import { createBookingRepo } from '@/booking/repository';
import { createGatewayClient } from '@/booking/gateway-client';
import { runAutoEmails } from '@/booking/auto-emails';
import { sendBookingConfirmation, sendReviewRequest, sendStatusEmail } from '@/booking/notify';
import { correoDeCierre } from '@/booking/lib/cierre-organizador';
import { runTripEmails } from '@/acompanamiento/viajes-correos';
import { runVigilanciaTangol } from '@/acompanamiento/vigilancia';
import { documentosDeps } from '@/itinerario/documentos/deps';
import { DOCUMENTOS_ON } from '@/itinerario/documentos/lib/acceso';
import { esHoraDeVigilancia } from '@/acompanamiento/lib/vigilancia';
import { crossSellDepsFromEnv } from '@/notifications/cross-sell-deps';
import { marketingDepsFromEnv } from '@/marketing/deps';
import { getTourSummary, getMoreTours, contactFromEnv, calendarFromEnv } from '@/booking/tour-summary';
import { getWeather, coordsOf } from '@/notifications/weather';
import { sendEmail } from '@/notifications/resend';
import { avisarPush } from '@/pwa/push'; // REQ-12520
import { isBookingsEnabled, paidInRecommendations } from '@/booking/lib/flags';
import { freetourPromoFlags } from '@/freetour/lib/promo-policy';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { waitlistOn } from '@/waitlist/lib/flag';

export const dynamic = 'force-dynamic';

/**
 * Recordatorios (48 h y del día) y reseña post-tour. La llama el cron del Worker cada 5 minutos.
 * Todo detrás de EMAILS_ENABLED; la reseña además detrás de REVIEW_EMAILS_ENABLED
 * (hasta que exista la página de reseñas).
 */
export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) // REQ-11024
    {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // REQ-12504: retención de los documentos del viajero, una vez al día; no depende de los correos.
    if (DOCUMENTOS_ON && esHoraDeVigilancia(new Date())) await documentosDeps()?.limpiar(new Date().toISOString().slice(0, 10)).catch((e) => console.error('[documentos] limpieza:', (e as Error).message));
    const enabled = isBookingsEnabled(process.env.EMAILS_ENABLED);
    if (!enabled) return NextResponse.json({ success: true, skipped: 'emails_disabled' });

    const prisma = getPrisma();
    const repo = createBookingRepo(prisma);
    const gateway = createGatewayClient({ url: process.env.GATEWAY_URL ?? '', secret: process.env.GATEWAY_SECRET ?? '', fetch });
    const base = {
        enabled,
        lang: 'es' as const,
        siteUrl: process.env.SITE_URL ?? '',
        getTour: (id: number, l: 'es' | 'en') => getTourSummary(prisma, id, l),
        getMoreTours: (id: number, l: 'es' | 'en', site: string) => getMoreTours(prisma, id, l, site, { includePaid: paidInRecommendations(process.env) }),
        // REQ-081: «Más planes» sin FREETOUR mientras FREETOUR_POSTTOUR_PROMO_ENABLED esté apagada.
        freetourPostTourPromo: freetourPromoFlags(process.env as Record<string, string | undefined>).postTourPromo,
        contact: contactFromEnv(process.env as Record<string, string | undefined>),
        // REQ-264: venta cruzada sin FREETOUR en recordatorios y post-tour, tras EMAIL_CROSS_SELL_ENABLED (apagada).
        crossSell: crossSellDepsFromEnv(process.env as Record<string, string | undefined>),
        // REQ-11204: FREETOUR en «Más planes» solo después del tour y con consentimiento guardado; REQ-11203: baja en un clic.
        marketing: marketingDepsFromEnv(process.env as Record<string, string | undefined>),
        send: (email: { to: string; subject: string; html: string; text: string; headers?: Record<string, string> }) =>
            sendEmail({ apiKey: process.env.RESEND_API_KEY ?? '', fetch }, { replyTo: process.env.EMAIL_REPLY_TO, ...email, from: process.env.EMAIL_FROM ?? '' }),
    };
    const summary = await runAutoEmails({
        now: new Date(),
        reviewsEnabled: isBookingsEnabled(process.env.REVIEW_EMAILS_ENABLED),
        listCandidates: (from, to) => repo.listActiveBetween(from, to),
        sentKinds: (refs) => repo.sentKinds(refs),
        markSent: (ref, kind) => repo.markSent(ref, kind),
        freetourStatus: async (ref) => (await gateway.getBooking(ref)).status,
        setStatus: (ref, status) => repo.setStatus(ref, status),
        // REQ-11361: si FREETOUR canceló o rechazó, el cliente recibe su correo (con el .ics de cancelación).
        notifyClosed: async (record, status) => {
            const c = correoDeCierre(status);
            if (!c) return;
            await sendStatusEmail(c.kind, record, { ...base, calendar: calendarFromEnv(process.env as Record<string, string | undefined>) }, c.kind === 'canceled' ? { byOrganizer: true } : {});
            await avisarPush(record.email, 'cambio'); // REQ-12520
        },
        getDuration: async (id) => (id ? (await getTourSummary(prisma, id, 'es'))?.duration ?? null : null),
        send: async (kind, record) => {
            if (kind === 'review') return sendReviewRequest(record, base);
            const enviado = await sendBookingConfirmation(record, {
                      ...base,
                      getWeather: async (mp, eventDate) => {
                          const c = coordsOf(mp);
                          return c ? getWeather({ fetch, userAgent: 'TravelPuzzle/1.0 (+https://travelpuzzle.com.mx; info@travelpuzzle.com.mx)' }, { ...c, eventDate }) : null;
                      },
                  }, { variant: kind });
            if (enviado === 'sent') await avisarPush(record.email, 'recordatorio'); // REQ-12520
            return enviado;
        },
    });
    console.log('[correos automáticos]', JSON.stringify(summary));
    // REQ-11356 · REQ-11359: recordatorios y post-tour de Tangol, Big Bus y viajes bajo solicitud (mismo cron, sin variable nueva).
    const viajes = await import('@/acompanamiento/deps')
        .then(({ tripEmailDepsFromEnv }) => runTripEmails(tripEmailDepsFromEnv()))
        .catch((e) => ({ error: (e as Error).message }));
    console.log('[correos de viaje]', JSON.stringify(viajes));
    // REQ-11362: una vez al día, vigilancia de reservas de Tangol confirmadas (GetBookingDetails, solo lectura).
    const vigilancia = esHoraDeVigilancia(new Date())
        ? await import('@/acompanamiento/deps').then(async ({ vigilanciaDepsFromEnv }) => runVigilanciaTangol(await vigilanciaDepsFromEnv())).catch((e) => ({ error: (e as Error).message }))
        : null;
    if (vigilancia) console.log('[vigilancia tangol]', JSON.stringify(vigilancia));
    // REQ-11409: ronda de la lista de espera (mismo cron de 5 min, sin variable nueva). Solo con «lista-espera» en
    // ADULT_CONTACT_CHECK_ENABLED (OK del PO); con «lista-espera-preview» el cron no corre la ronda (no hay host de preview).
    const listaEspera = waitlistOn(process.env.ADULT_CONTACT_CHECK_ENABLED, null)
        ? await Promise.all([import('@/waitlist/round'), import('@/waitlist/deps')])
            .then(([{ runWaitlistRound }, { roundDepsFromEnv }]) => runWaitlistRound(roundDepsFromEnv(process.env as Record<string, string | undefined>)))
            .catch((e) => ({ error: (e as Error).message }))
        : null;
    if (listaEspera) console.log('[lista de espera]', JSON.stringify(listaEspera));
    // REQ-11984: una ronda con errores no se reporta como éxito.
    const esperaOk = !listaEspera || !('error' in listaEspera || listaEspera.errores);
    return NextResponse.json({ success: esperaOk, ...summary, viajes, ...(vigilancia ? { vigilancia } : {}), ...(listaEspera ? { listaEspera } : {}) });
}
