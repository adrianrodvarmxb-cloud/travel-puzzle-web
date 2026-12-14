import type { FichaModel } from '@/ficha/lib/model';
import { freetourCalendarSource } from '@/ficha/lib/calendar-control';
import { tangolReserveLink } from '@/ficha/lib/reserve-link';
import type { BookingControls } from './BookingControl';
import { FreetourCalendar } from './FreetourCalendar';
import { ReserveLink } from './ReserveLink';

/**
 * REQ-10925 · Controles de reserva registrados para una ficha (OCP: `BookingControl` no conoce calendarios). El
 * calendario en vivo de FREETOUR, cuando `freetourCalendarSource` lo decide; REQ-11326: el botón «Reservar» de Tangol
 * hacia `/reservar/<slug>` cuando el flujo único está encendido para el host (`reserveFlowOn`). Para el resto, vacío
 * y el panel sigue con el asesor (INC-020).
 */
export function fichaControls(
    ficha: Pick<FichaModel, 'provider' | 'id' | 'externalRef' | 'booking' | 'slug' | 'lang'>,
    opts: { reserveFlowOn?: boolean } = {},
): BookingControls {
    const src = freetourCalendarSource(ficha);
    if (src) {
        const Calendar = () => <FreetourCalendar tourId={src.tourId} sourceId={src.sourceId} />;
        return { calendar: Calendar };
    }
    const link = tangolReserveLink(ficha, opts.reserveFlowOn === true); // REQ-11326
    if (link) {
        const Reserve = () => <ReserveLink view={link} />;
        return { 'request-form': Reserve };
    }
    return {};
}
