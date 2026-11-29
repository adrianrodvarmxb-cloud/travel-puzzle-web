import { NextResponse } from 'next/server';
import { bookingFlowUnicoOn } from '@/booking/lib/flow';
import { bookingPagePath } from '@/booking/lib/flow-page';
import { detailsReturnPath, tangolDetailsFromForm, type FormValues } from '@/booking/lib/tangol-details';
import { tangolPeopleFromQuery } from '@/booking/lib/tangol-steps';

export const dynamic = 'force-dynamic';

const SLUG = /^[a-z0-9-]{1,200}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const CODE = /^[A-Za-z0-9]{1,10}$/;

/** El formulario (x-www-form-urlencoded o multipart) como texto plano; null si no se puede leer. */
async function leer(request: Request): Promise<FormValues | null> {
    try {
        const fd = await request.formData();
        const out: FormValues = {};
        fd.forEach((v, k) => {
            if (typeof v !== 'string') return;
            const prev = out[k];
            out[k] = prev === undefined ? v : Array.isArray(prev) ? [...prev, v] : [prev, v];
        });
        return out;
    } catch {
        return null;
    }
}

const texto = (f: FormValues, k: string) => (Array.isArray(f[k]) ? f[k]![0] : f[k]) ?? '';

/**
 * REQ-10962 · Ola 8, paso «tus datos» de Tangol. Recibe el formulario del paso, lo valida y regresa al paso con el
 * motivo. HOY NO RESERVA NI COBRA: con el formulario válido contesta `error=disabled` (el cobro con retención de
 * Stripe es el PR 4, G1 = B; `MakeBooking` por la pasarela es el PR 4a) y el cliente cae al asesor. No guarda nada.
 * Sin la bandera `BOOKING_FLOW_UNICO_ENABLED` (o en «preview» fuera de un host de preview) la ruta no existe: 404.
 */
// REQ-10962
export async function POST(request: Request) {
    const env = process.env as Record<string, string | undefined>;
    if (!bookingFlowUnicoOn(env, request.headers.get('host'))) return new NextResponse(null, { status: 404 });

    const form = await leer(request);
    const slug = form ? bookingPagePath(texto(form, 'slug')).slice('/reservar/'.length) : '';
    if (!form || !SLUG.test(slug)) return NextResponse.json({ error: 'Revisa tus datos.' }, { status: 400 });

    const fecha = texto(form, 'fecha');
    const opcion = texto(form, 'opcion');
    const vuelta = (error: 'datos' | 'travellers-count' | 'disabled') =>
        NextResponse.redirect(
            new URL(detailsReturnPath({ slug, date: FECHA.test(fecha) ? fecha : null, option: CODE.test(opcion) ? opcion : null, people: tangolPeopleFromQuery(form) }, error), request.url),
            303,
        );

    const parsed = tangolDetailsFromForm(form);
    if (!parsed.ok) return vuelta(parsed.code);
    // PR 4 (REQ-10766, G1 = B): aquí irá re-cotizar en vivo (G10 = A), `checkTravellers` con las edades de la ficha y la
    // recogida de la opción, la retención en Stripe y el alta en `TripRequest` + `Payment` (G11 = A). Nada de eso existe aún.
    return vuelta('disabled');
}
