import { notFound } from 'next/navigation';
import { isMarketingConsentEnabled } from '@/legal/lib/marketing-consent';
import { EventDetailClient } from '@/components/events/EventDetailClient';
import { getRouteLanguage } from '@/i18n/server';
import { isBookingsEnabled } from '@/booking/lib/flags';
import { isAdultContactCheckEnabled } from '@/booking/lib/adult-contact';
import { contactFromEnv } from '@/booking/tour-summary';
import { siteFooterFromEnv } from '@/layout/lib/site-footer';
import { whatsappUrl } from '@/notifications/lib/email-layout';
import { headers } from 'next/headers';
import { waitlistOn, waitlistWhatsappOn } from '@/waitlist/lib/flag';

interface EventDetailPageProps {
    params: Promise<{ id: string }>;
    searchParams: Promise<{
        language?: string;
        date?: string;
        time?: string;
        /** REQ-11408: Tour.id del catálogo (lo pone el calendario de la ficha). */
        tour?: string;
    }>;
}

export const dynamic = 'force-dynamic';

export default async function EventDetailPage({ params, searchParams }: EventDetailPageProps) {
    // Get language from cookies, default to 'en'
    const language = await getRouteLanguage();

    // Get event ID from params
    const { id } = await params;
    const eventId = id;

    if (!eventId) {
        notFound();
    }

    // Extract search params
    const resolvedSearchParams = await searchParams;
    const eventLanguage = resolvedSearchParams.language || 'English';
    const eventDate = resolvedSearchParams.date || '';
    const eventTime = resolvedSearchParams.time || '';
    // REQ-11408: lista de espera tras el segundo valor de ADULT_CONTACT_CHECK_ENABLED (sin variable nueva).
    const flag = process.env.ADULT_CONTACT_CHECK_ENABLED;
    const waitlist = waitlistOn(flag, (await headers()).get('host')) ? { whatsapp: waitlistWhatsappOn(flag) } : null;
    const tourId = /^[A-Za-z0-9_-]{1,40}$/.test(resolvedSearchParams.tour ?? '') ? resolvedSearchParams.tour! : null;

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
        />
    );
}


/** WhatsApp y redes para el marco con estilo de correo. */
function contactFor() {
    const c = contactFromEnv(process.env as Record<string, string | undefined>);
    return { wa: whatsappUrl(c.whatsapp, 'Hola Travel Puzzle, tengo una duda antes de reservar.'), socials: c.socials };
}
