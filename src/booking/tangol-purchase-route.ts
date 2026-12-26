/**
 * REQ-10964 · El manejador de `POST /api/tangol/compra` fuera de `route.ts` (Next solo admite ahí los métodos HTTP):
 * recibe el cargador de dependencias por parámetro para probarse sin base ni Stripe.
 */
import { conCookieDeFolio } from '@/trips/lib/folio-cookie';
import { NextResponse } from 'next/server';
import { bookingFlowUnicoOn } from '@/booking/lib/flow';
import { bookingPagePath } from '@/booking/lib/flow-page';
import { detailsReturnPath, tangolDetailsFromForm, type DetailsError, type FormValues } from '@/booking/lib/tangol-details';
import { seenTotal, type PurchaseCode } from '@/booking/lib/tangol-purchase';
import { tangolPeopleFromQuery } from '@/booking/lib/tangol-steps';
import { startTangolPurchase, type TangolPurchaseDeps } from '@/booking/tangol-purchase';
import { sessionIdentity } from '@/accounts/booking-session';
import { loginUrlFor, type BookingIdentity } from '@/accounts/lib/booking-identity';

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

/** REQ-10964: el motivo del orquestador como `?error=` del paso; sin tour o sin Stripe el cliente cae al asesor. */
// REQ-10964
export function errorDeCompra(code: PurchaseCode): DetailsError {
    if (code === 'not-found' || code === 'stripe-error') return 'unavailable';
    return code;
}

/** Las dependencias reales se arman en cada petición (DIP); la prueba las inyecta. */
// REQ-10964
export type PurchaseDepsLoader = (env: Record<string, string | undefined>) => Promise<TangolPurchaseDeps>;
export const depsReales: PurchaseDepsLoader = async (env) => (await import('@/booking/tangol-purchase-deps')).tangolPurchaseDeps(env);

/**
 * REQ-10962 · Ola 8, paso «tus datos» de Tangol. Recibe el formulario del paso, lo valida y regresa al paso con el
 * motivo si algo falla. REQ-10964 (PR 4): con el formulario válido re-cotiza en vivo (G10 = A), comprueba las edades y
 * el hotel, y solo con `STRIPE_HOLD_ENABLED` y `STRIPE_ENABLED` encendidas da de alta `TripRequest` + `Payment`
 * (G11 = A) y manda al cliente al checkout de retención de Stripe (G1 = B); con la retención apagada contesta
 * `error=disabled` y nada se guarda (hoy). `MakeBooking` por la pasarela es el PR 4a. Sin la bandera
 * `BOOKING_FLOW_UNICO_ENABLED` (o en «preview» fuera de un host de preview) la ruta no existe: 404.
 */
/** La ruta con las dependencias por parámetro; `route.ts` pasa las reales y la prueba las suyas. */
// REQ-10962, REQ-10964
export async function compra(request: Request, deps: PurchaseDepsLoader, identity: (email: string) => Promise<BookingIdentity> = sessionIdentity) {
    const env = process.env as Record<string, string | undefined>;
    if (!bookingFlowUnicoOn(env, request.headers.get('host'))) return new NextResponse(null, { status: 404 });

    const form = await leer(request);
    const slug = form ? bookingPagePath(texto(form, 'slug')).slice('/reservar/'.length) : '';
    if (!form || !SLUG.test(slug)) return NextResponse.json({ error: 'Revisa tus datos.' }, { status: 400 });

    const fecha = texto(form, 'fecha');
    const opcion = texto(form, 'opcion');
    const vuelta = (error: DetailsError) =>
        NextResponse.redirect(
            new URL(detailsReturnPath({ slug, date: FECHA.test(fecha) ? fecha : null, option: CODE.test(opcion) ? opcion : null, people: tangolPeopleFromQuery(form) }, error), request.url),
            303,
        );

    const parsed = tangolDetailsFromForm(form);
    if (!parsed.ok) return vuelta(parsed.code);
    // REQ-11075: sin sesión, a entrar y de regreso a este paso; con sesión, el correo de la reserva es el verificado.
    const who = await identity(parsed.value.holder.email);
    if (!who.ok) {
        const back = detailsReturnPath({ slug, date: FECHA.test(fecha) ? fecha : null, option: CODE.test(opcion) ? opcion : null, people: tangolPeopleFromQuery(form) });
        return NextResponse.redirect(new URL(loginUrlFor(back), request.url), 303);
    }
    parsed.value.holder.email = who.email;
    const r = await startTangolPurchase(parsed.value, seenTotal(texto(form, 'total')), await deps(env));
    if (!r.ok) return vuelta(errorDeCompra(r.code));
    // Retención abierta: el cliente paga en Stripe; el aviso «held» del webhook (REQ-3482) cierra el ciclo y PR 4a reserva.
    return conCookieDeFolio(NextResponse.redirect(r.url, 303), env, r.ref); // REQ-12263
}
