'use client';

import { useState } from 'react';
import { useEventDetailFTData } from '@/lib/api/hooks';
import { useLanguage } from '@/lib/language-context';
import { CalendarAvailabilityService } from '@/lib/services/calendar/CalendarAvailabilityService';
import { BookingPass, SupportCard } from '@/components/booking/email-ui';
import { EventBookingForm } from './EventBookingForm';
import { AgregarEvento } from './AgregarEvento';
import { EventBookingConfirm } from './EventBookingConfirm';
import { BookingFormProvider, useBookingForm } from './Contexts';
import { paidPolicyConfirmed } from '@/tours/lib/paid-policy';
import { groupIsPaid } from '@/booking/lib/paid-price';
import { WaitlistForm } from '@/components/waitlist/WaitlistForm';
import { waitlistCopy } from '@/waitlist/lib/messages';
import { eventIsFull } from '@/waitlist/lib/messages';

interface EventDetailData {
    id: number;
    isAvailable: boolean;
    minAdultsPerBooking: number;
    availableAdultPlaces: number;
    fullPricePerGroup: Record<string, number>;
    payableNowPricePerGroup: Record<string, number>;
    isPartiallyPaid: boolean;
}

interface EventBookingFormClientProps {
    eventId: string;
    language: string;
    languageDisplayName: string;
    languageFlag: string;
    date: string;
    time: string;
    bookingsEnabled: boolean;
    wa: string | null;
    paidEnabled?: boolean;
    /** REQ-083: ADULT_CONTACT_CHECK_ENABLED. */
    adultContactCheck?: boolean;
    /** REQ-11202: MARKETING_CONSENT_ENABLED. */
    marketingConsentEnabled?: boolean;
    /** REQ-11408: lista de espera encendida (null = apagada) y si ofrece WhatsApp. */
    waitlist?: { whatsapp: boolean } | null;
    /** REQ-11408: Tour.id del catálogo, para el título del aviso. */
    tourId?: string | null;
    /** REQ-11738: personas del carrito, aviso del segundo pago del viaje y «Agregar a mi viaje» encendido. */
    adults?: number;
    segundoPago?: string | null;
    cartAdd?: boolean;
}

/** Dos pasos: 01 Personas + 02 Tus datos → 03 Confirmar. La lógica vive en BookingFormProvider. */
export function EventBookingFormClient(props: EventBookingFormClientProps) {
    return (
        <BookingFormProvider eventId={props.eventId} bookingsEnabled={props.bookingsEnabled} adultContactCheck={props.adultContactCheck} marketingConsentEnabled={props.marketingConsentEnabled} adults={props.adults}>
            <Steps {...props} />
        </BookingFormProvider>
    );
}

function Steps({ language, languageDisplayName, languageFlag, date, time, eventId, wa, paidEnabled = false, waitlist = null, tourId = null, segundoPago = null, cartAdd = false }: EventBookingFormClientProps) {
    const { data: eventDetailFTData, isLoading, error } = useEventDetailFTData(eventId);
    const { language: uiLanguage } = useLanguage();
    const { form } = useBookingForm();
    const [step, setStep] = useState<1 | 2>(1);
    const eventDetailData: EventDetailData | undefined = eventDetailFTData?.data;
    const people = form.adults + form.children;
    const full = eventDetailData?.fullPricePerGroup?.[String(form.adults)];
    const now = eventDetailData?.payableNowPricePerGroup?.[String(form.adults)];
    const policy = paidEnabled && full !== undefined && full > 0
        ? paidPolicyConfirmed({ fullPrice: full, payNow: now ?? full, isPartiallyPaid: !!eventDetailData?.isPartiallyPaid, currency: 'EUR' }, uiLanguage)
        : null;
    // REQ-935: el formulario no guarda el precio (form.price queda en 0); se decide con la tabla del evento.
    const espera = waitlist && eventIsFull(eventDetailData) ? waitlistCopy(uiLanguage) : null; // REQ-12297, REQ-12298
    const isPaid = groupIsPaid(eventDetailData?.fullPricePerGroup, form.adults, form.children);

    return (
        <>
            <div className="px-5 pt-4">
                <BookingPass
                    label={espera?.date ?? 'Fecha de la experiencia'}
                    value={CalendarAvailabilityService.formatDateDisplay(date, uiLanguage)}
                    /* REQ-12297: con la fecha llena aún no hay personas elegidas; las pide la lista de espera. */
                    cells={[[espera?.time ?? 'Hora', time], [espera?.lang ?? 'Idioma', `${languageFlag} ${languageDisplayName}`], ...(espera ? [] : [['Quiénes', `${people} ${people === 1 ? 'persona' : 'personas'}`] as [string, string]])]}
                />
            </div>
            {segundoPago && <p data-segundo-pago className="mx-5 mt-4 rounded-xl border border-[#E6EBF5] bg-[#F4F7FD] px-4 py-3 text-sm font-semibold text-[#0A1330]">{segundoPago}</p>}
            {waitlist && eventIsFull(eventDetailData) ? (
                // REQ-11408: evento lleno con la lista de espera encendida: «Avísame si se libera» en lugar de reservar.
                <WaitlistForm eventId={eventId} tourId={tourId} date={date} time={time} eventLanguage={language} adults={form.adults} whatsapp={waitlist.whatsapp} />
            ) : step === 1 ? (
                <EventBookingForm
                    language={language}
                    eventDetailData={eventDetailData}
                    isLoading={isLoading}
                    error={error}
                    onNext={() => setStep(2)}
                />
            ) : (
                <EventBookingConfirm onBack={() => setStep(1)} policy={policy} isPaid={isPaid} paidEnabled={paidEnabled} />
            )}
            {/* REQ-11738, REQ-12539: free tour o pago completo en línea; con anticipo o pago a la llegada se reserva aquí. */}
            {cartAdd && tourId && step === 1 && (!isPaid || (paidEnabled && (now ?? full) === full)) && !eventIsFull(eventDetailData) && <AgregarEvento eventId={eventId} tourId={tourId} adults={form.adults} />}
            {wa && <SupportCard /* REQ-11816: la ayuda no es un paso; con «Entra para reservar» se leía 01 y 03 */ wa={wa} text="¿Dudas antes de reservar? Escríbenos por WhatsApp y te ayudamos." />}
        </>
    );
}
