'use client';

import { useLanguage } from '@/lib/language-context';
import { useEventsByTourFTData } from '@/lib/api/hooks/useEventsByTourFTData';
import { TourAvailabilityCalendar } from '@/components/tours/one/TourAvailabilityCalendar';
import { TourAvailabilityCalendarSkeleton } from '@/components/tours/one/TourAvailabilityCalendarSkeleton';
import { CalendarError } from './CalendarError';
import { calendarState } from '@/ficha/lib/calendar-state';
import type { FreetourCalendarSource } from '@/ficha/lib/calendar-control';

/**
 * REQ-10925 (paridad con la plantilla vieja, REQ-10911) · Control `calendar` del panel de la ficha única para FREETOUR:
 * el mismo calendario en vivo de hoy (`TourAvailabilityCalendar`, eventos por `/api/freetour/tours/{id}/events`, E2),
 * con su esqueleto mientras carga y el aviso de hoy si no hay fechas. Recibe la fuente ya decidida por
 * `freetourCalendarSource` (DIP); no lee proveedor ni banderas. Solo cliente: los eventos cambian cada día.
 */
export function FreetourCalendar({ tourId, sourceId }: FreetourCalendarSource) {
    const { t } = useLanguage();
    const { data: events, isLoading, error, refetch } = useEventsByTourFTData(sourceId);
    const state = calendarState({ isLoading, error, count: events.length }); // REQ-11927
    if (state === 'loading') return <TourAvailabilityCalendarSkeleton />;
    if (state === 'error') return <CalendarError onRetry={() => void refetch()} />;
    if (state === 'empty') return <div className="text-center py-6 text-muted-foreground">{t('tours.noAvailability')}</div>;
    return <TourAvailabilityCalendar events={events} tourId={tourId} />;
}
