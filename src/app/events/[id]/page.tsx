import { notFound } from 'next/navigation';
import { freeTourClient } from '@/lib/api/freetour-client';
import { publicTourId } from '@/lib/api/lib/public-proxy';
import { isMarketingConsentEnabled } from '@/legal/lib/marketing-consent';
import { EventDetailClient } from '@/components/events/EventDetailClient';
import { getRouteLanguage } from '@/i18n/server';
import { isBookingsEnabled } from '@/booking/lib/flags';
import { isAdultContactCheckEnabled } from '@/booking/lib/adult-contact';
import { contactFromEnv } from '@/booking/tour-summary';
import { siteFooterFromEnv } from '@/layout/lib/site-footer';
import { whatsappUrl } from '@/notifications/lib/email-layout';
import { headers } from 'next/headers';
import { cartAddOn } from '@/cart/lib/flags';
import { cartCopy } from '@/cart/lib/copy';
import { waitlistOn, waitlistWhatsappOn } from '@/waitlist/lib/flag';

interface EventDetailPageProps {
    params: Promise<{ id: string }>;
    searchParams: Promise<{
        language?: string;
        date?: string;
        time?: string;
        /** REQ-11408: Tour.id del catálogo (lo pone el calendario de la ficha). */
        tour?: string;
        /** REQ-11738: personas ya elegidas en el carrito y segundo pago del viaje. */
        adultos?: string;
        segundo?: string;
    }>;
}

export const dynamic = 'force-dynamic';

// REQ-12002: el paso de reserva no se indexa.
export const metadata = { robots: { index: false, follow: true } };

export default async function EventDetailPage({ params, searchParams }: EventDetailPageProps) {
    // Get language from cookies, default to 'en'
    const language = await getRouteLanguage();

    // Get event ID from params
    const { id } = await params;
    const eventId = id;

    // REQ-12002: 404 solo si FREETOUR dice que no existe; si está caído, la página se pinta como antes.
    if (!publicTourId(eventId)) notFound();
    await freeTourClient.fetchEventDetailById(eventId).catch((e: { status?: number }) => { if (e?.status === 404) notFound(); });

    // Extract search params
    const resolvedSearchParams = await searchParams;
    const eventLanguage = resolvedSearchParams.language || 'English';
    const eventDate = resolvedSearchParams.date || '';
    const eventTime = resolvedSearchParams.time || '';
    // REQ-11408: lista de espera tras el segundo valor de ADULT_CONTACT_CHECK_ENABLED (sin variable nueva).
    const flag = process.env.ADULT_CONTACT_CHECK_ENABLED;
    const host = (await headers()).get('host');
    const waitlist = waitlistOn(flag, host) ? { whatsapp: waitlistWhatsappOn(flag) } : null;
    const tourId = /^[A-Za-z0-9_-]{1,40}$/.test(resolvedSearchParams.tour ?? '') ? resolvedSearchParams.tour! : null;

    const adults = Number(resolvedSearchParams.adultos);
    const segundo = resolvedSearchParams.segundo === '1';

    return (
        <EventDetailClient
            eventId={eventId}
            initialLanguage={language}
            language={eventLanguage}
            date={eventDate}
            time={eventTime}
            bookingsEnabled={isBookingsEnabled(process.env.BOOKINGS_ENABLED)}
            contact={contactFor()}
            site={siteFooterFromEnv(process.env as Record<string, string | undefined>)}
            paidEnabled={isBookingsEnabled(process.env.PAID_TOURS_ENABLED)}
            adultContactCheck={isAdultContactCheckEnabled(process.env.ADULT_CONTACT_CHECK_ENABLED)}
            marketingConsentEnabled={isMarketingConsentEnabled(process.env.MARKETING_CONSENT_ENABLED)}
            waitlist={waitlist}
            tourId={tourId}
            adults={Number.isInteger(adults) && adults >= 1 && adults <= 20 ? adults : undefined}
            segundoPago={segundo ? cartCopy(language).lastPay : null}
            cartAdd={!segundo && cartAddOn(process.env as Record<string, string | undefined>, host)}
        />
    );
}


/** WhatsApp y redes para el marco con estilo de correo. */
function contactFor() {
    const c = contactFromEnv(process.env as Record<string, string | undefined>);
    return { wa: whatsappUrl(c.whatsapp, 'Hola Travel Puzzle, tengo una duda antes de reservar.'), socials: c.socials };
}
