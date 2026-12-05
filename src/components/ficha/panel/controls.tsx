import type { FichaModel } from '@/ficha/lib/model';
import { freetourCalendarSource } from '@/ficha/lib/calendar-control';
import type { BookingControls } from './BookingControl';
import { FreetourCalendar } from './FreetourCalendar';

/**
 * REQ-10925 · Controles de reserva registrados para una ficha (OCP: `BookingControl` no conoce calendarios). Hoy solo
 * el calendario en vivo de FREETOUR, cuando `freetourCalendarSource` lo decide; para el resto, vacío y el panel sigue
 * con el asesor (INC-020). Los demás controles (caja de compra, formulario) entran con sus olas.
 */
export function fichaControls(ficha: Pick<FichaModel, 'provider' | 'id' | 'externalRef' | 'booking'>): BookingControls {
    const src = freetourCalendarSource(ficha);
    if (!src) return {};
    const Calendar = () => <FreetourCalendar tourId={src.tourId} sourceId={src.sourceId} />;
    return { calendar: Calendar };
}
