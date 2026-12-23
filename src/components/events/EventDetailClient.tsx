'use client';

import { SupportedLanguage } from '@/types';
import { CalendarAvailabilityService } from '@/lib/services/calendar/CalendarAvailabilityService';
import { useLanguage } from '@/lib/language-context';
import { EmailFrame, Hero } from '@/components/booking/email-ui';
import type { SiteFooterData } from '@/layout/lib/site-footer';
import { EventBackButton } from './EventBackButton';
import { EventBookingFormClient } from './EventBookingFormClient';
import { useEventDetailFTData } from '@/lib/api/hooks';
import { encabezadoReserva, eventIsFull } from '@/waitlist/lib/messages';

interface EventDetailClientProps {
    eventId: string;
    initialLanguage: SupportedLanguage;
    language: string;
    date: string;
    time: string;
    /** Interruptor BOOKINGS_ENABLED (lo decide el servidor). */
    bookingsEnabled: boolean;
    /** WhatsApp y redes para el marco (los arma el servidor). */
    contact: { wa: string | null; socials: { name: string; url: string }[] };
    /** REQ-303: pie del home. */
    site: SiteFooterData;
    /** PAID_TOURS_ENABLED: muestra pago, cancelación y no presentarse en tours con costo. */
    paidEnabled?: boolean;
    /** REQ-083: ADULT_CONTACT_CHECK_ENABLED, casilla «soy mayor de edad». */
    adultContactCheck?: boolean;
    /** REQ-11202: MARKETING_CONSENT_ENABLED, casilla de recomendaciones. */
    marketingConsentEnabled?: boolean;
    /** REQ-11408: lista de espera (null = apagada). */
    waitlist?: { whatsapp: boolean } | null;
    /** REQ-11408: Tour.id del catálogo. */
    tourId?: string | null;
    /** REQ-11738: personas del carrito, aviso del segundo pago del viaje y «Agregar a mi viaje» encendido. */
    adults?: number;
    segundoPago?: string | null;
    cartAdd?: boolean;
}

/** Paso de reserva con el mismo lenguaje visual que los correos y "Mi reserva". */
export function EventDetailClient({
    eventId,
    language: eventLanguage,
    date: eventDate,
    time: eventTime,
    bookingsEnabled,
    contact,
    site,
    paidEnabled = false,
    adultContactCheck = false,
    marketingConsentEnabled = false,
    waitlist = null,
    tourId = null,
    adults,
    segundoPago = null,
    cartAdd = false,
}: EventDetailClientProps) {
    const { t, language: uiLanguage } = useLanguage();
    const { data } = useEventDetailFTData(eventId); // misma consulta que el formulario (react-query la comparte)
    const llena = !!waitlist && !!eventDate && !!eventTime && eventIsFull(data?.data); // REQ-12297
    const encabezado = encabezadoReserva(llena, bookingsEnabled, uiLanguage);
    const languageDisplayName = CalendarAvailabilityService.LANGUAGE_NAMES[eventLanguage] || eventLanguage;
    const languageFlag = CalendarAvailabilityService.LANGUAGE_FLAGS[eventLanguage] || '🌐';

    return (
        <EmailFrame wa={contact.wa} socials={contact.socials} site={site}>
            <Hero
                status={encabezado.status}
                dot={bookingsEnabled ? 'bg-[#EAF54F]' : 'bg-[#9AAEE0]'}
                statusText="text-[#F3F8B0]"
                title={encabezado.title}
                subtitle={encabezado.subtitle}
            />
            <div className="px-5 pt-4">
                <EventBackButton backText={t('common.back', 'Back')} />
            </div>
            {eventDate && eventTime ? (
                <EventBookingFormClient
                    eventId={eventId}
                    language={eventLanguage}
                    languageDisplayName={languageDisplayName}
                    languageFlag={languageFlag}
                    date={eventDate}
                    time={eventTime}
                    bookingsEnabled={bookingsEnabled}
                    wa={contact.wa}
                    paidEnabled={paidEnabled}
                    adultContactCheck={adultContactCheck}
                    marketingConsentEnabled={marketingConsentEnabled}
                    waitlist={waitlist}
                    tourId={tourId}
                    adults={adults}
                    segundoPago={segundoPago}
                    cartAdd={cartAdd}
                />
            ) : (
                <p className="px-6 py-8 text-sm text-gray-600">Elige primero la fecha y el horario en la ficha del tour.</p>
            )}
        </EmailFrame>
    );
}
