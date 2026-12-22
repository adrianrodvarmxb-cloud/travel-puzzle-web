'use client';

import { nextStepAfterBooking } from '@/booking/lib/after-booking';
import { consentField } from '@/marketing/lib/consent';
import React, { createContext, useContext, ReactNode, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { buildFTBookingDTO, FTBookingErrorsMap, FTBookingHandlers } from '@/lib/api/schemas/FTBooking.Schema';
import { useFormBuilder } from '@/lib/utils/forms';
import { IzFTBookingDTO } from '@/lib/api/schemas/FTBooking.Schema';
import { StateAction } from '@/globals';
import type { Booking } from '@/booking/gateway-client';
import { checkAdultContact } from '@/booking/lib/adult-contact';

interface BookingFormContextValue {
    form: IzFTBookingDTO;
    setForm: StateAction<IzFTBookingDTO>;
    errors: FTBookingErrorsMap;
    setErrors: StateAction<FTBookingErrorsMap>;
    handlers: FTBookingHandlers;
    isFormValid: () => boolean;
    resetForm: () => void;
    labels?: Partial<Record<keyof IzFTBookingDTO, string>>;
    submitBooking: () => Promise<void>;
    isSubmitting: boolean;
    submitError: string | null;
    isReady: boolean;
    /** Interruptor BOOKINGS_ENABLED. */
    bookingsEnabled: boolean;
    /** Reserva confirmada por Freetour (cuando ya se reservó). */
    booking: Booking | null;
    /** REQ-182: enlace a «Arma tu viaje» que devuelve el servidor (solo con ARMA_TU_VIAJE_ENABLED). */
    tripUrl: string | null;
    /** REQ-083: ADULT_CONTACT_CHECK_ENABLED; si está encendida, el contacto debe declararse adulto. */
    adultContactCheck: boolean;
    contactIsAdult: boolean;
    setContactIsAdult: (v: boolean) => void;
    /** REQ-11202: MARKETING_CONSENT_ENABLED; casilla opcional de recomendaciones, sin marcar. */
    marketingConsentEnabled: boolean;
    marketingConsent: boolean;
    setMarketingConsent: (v: boolean) => void;
}

const BookingFormContext = createContext<BookingFormContextValue | undefined>(undefined);

interface BookingFormProviderProps {
    children: ReactNode;
    eventId: string;
    bookingsEnabled: boolean;
    adultContactCheck?: boolean;
    marketingConsentEnabled?: boolean;
    /** REQ-11738: personas ya elegidas en el carrito. */
    adults?: number;
}

export function BookingFormProvider({ children, eventId, bookingsEnabled, adultContactCheck = false, marketingConsentEnabled = false, adults }: BookingFormProviderProps) {
    const { data: session } = useSession();
    const builderService = buildFTBookingDTO();
    const {
        form,
        setForm,
        errors,
        setErrors,
        handlers,
        isFormValid,
        resetForm,
        labels,
        isReady,
    } = useFormBuilder({ builderService });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [booking, setBooking] = useState<Booking | null>(null);
    const [tripUrl, setTripUrl] = useState<string | null>(null);
    // REQ-083: casilla «soy mayor de edad», sin marcar por omisión.
    const [contactIsAdult, setContactIsAdult] = useState(false);
    // REQ-11202: casilla de recomendaciones, sin marcar por omisión.
    const [marketingConsent, setMarketingConsent] = useState(false);
    // Un token por formulario: si el envío se repite (doble clic, reintento), la pasarela no duplica la reserva.
    const [idempotencyKey] = useState(() => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : undefined));

    // Auto-fill form with authenticated user's data
    useEffect(() => {
        // Set eventId
        handlers.eventId(Number(eventId));

        if (session?.user) {
            // Auto-fill customer data if fields are empty
            if (!form.customer.email && session.user.email) {
                handlers.customer.email(session.user.email);
            }
            if (!form.customer.firstName && session.user.name) {
                // Try to split name into first and last name
                const nameParts = session.user.name.split(' ');
                if (nameParts.length > 0) {
                    handlers.customer.firstName(nameParts[0]);
                }
                if (nameParts.length > 1) {
                    handlers.customer.lastName(nameParts.slice(1).join(' '));
                }
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [session?.user?.email, session?.user?.name, eventId]);

    useEffect(() => {
        if (adults) handlers.adults(adults); // REQ-11738
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [adults]);

    const submitBooking = async () => {
        setSubmitError(null);

        // Validate form
        if (!isFormValid()) {
            setSubmitError('Revisa los datos del formulario antes de confirmar.');
            return;
        }
        if (!checkAdultContact(contactIsAdult, adultContactCheck).ok) {
            setSubmitError('La persona de contacto de la reserva debe ser mayor de edad.');
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await fetch('/api/freetour/booking', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ ...form, idempotencyKey, ...(adultContactCheck && { contactIsAdult }), ...consentField(marketingConsentEnabled, marketingConsent) }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'No pudimos confirmar tu reserva. Intenta de nuevo.');
            }

            // REQ-011: tour de pago → checkout de pago; free tour → confirmación aquí.
            const next = nextStepAfterBooking(result);
            if (next.kind === 'pay') {
                window.location.assign(next.url);
                return;
            }
            setTripUrl(typeof result.tripUrl === 'string' && result.tripUrl.startsWith('/arma-tu-viaje?') ? result.tripUrl : null);
            setBooking(result.booking);
        } catch (error) {
            setSubmitError(error instanceof Error ? error.message : 'No pudimos confirmar tu reserva. Intenta de nuevo.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const value: BookingFormContextValue = {
        form,
        setForm,
        errors,
        setErrors,
        handlers,
        isFormValid,
        resetForm,
        labels,
        submitBooking,
        isSubmitting,
        submitError,
        isReady,
        bookingsEnabled,
        booking,
        tripUrl,
        adultContactCheck,
        contactIsAdult,
        setContactIsAdult,
        marketingConsentEnabled,
        marketingConsent,
        setMarketingConsent,
    };

    return (
        <BookingFormContext.Provider value={value}>
            {children}
        </BookingFormContext.Provider>
    );
}

export function useBookingForm() {
    const context = useContext(BookingFormContext);
    if (context === undefined) {
        throw new Error('useBookingForm must be used within a BookingFormProvider');
    }
    return context;
}

