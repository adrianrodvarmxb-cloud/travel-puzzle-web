'use client';

import { useState, type ComponentProps } from 'react';
import { ProviderDateCalendar } from '@/components/tours/one/ProviderDateCalendar';
import { TripRequestForm } from '@/components/trips/TripRequestForm';
import type { CalendarViewModel } from '@/tours/lib/calendar-view';

/**
 * REQ-11147: une el calendario de la ficha del viaje con el formulario de solicitud. Una sola responsabilidad: guardar la
 * fecha elegida y pasarla a los dos (DIP: cada uno la recibe por props). Un clic en un día llena «Fecha»; escribir la fecha
 * en el campo la marca en el calendario.
 */
// REQ-11147
export function TripCalendarioSolicitud({ calendario, form }: { calendario: CalendarViewModel; form: ComponentProps<typeof TripRequestForm> }) {
    const [fecha, setFecha] = useState<string | null>(form.prellenado?.fecha ?? null);
    return (
        <>
            <div data-calendario-viaje="true">
                <ProviderDateCalendar view={calendario} selected={fecha} onSelect={setFecha} />
            </div>
            <TripRequestForm {...form} fechaElegida={fecha} onFechaCambia={(f) => setFecha(f || null)} />
        </>
    );
}
