import { notFound, redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getRouteLanguage } from '@/i18n/server';
import { Navbar } from '@/components/layout/Navbar';
import { SiteFooter } from '@/components/home/v2/SiteFooter';
import { siteFooterFromEnv } from '@/layout/lib/site-footer';
import { AdvisorLink } from '@/components/ficha/panel/AdvisorLink';
import { MilaAcompana } from '@/components/reserva/MilaAcompana'; // REQ-11760
import { MilaChat } from '@/components/reserva/MilaChat'; // REQ-11767
import { MILA_CHAT_COPY, milaChatOn, milaContexto } from '@/booking/lib/mila-chat';
import { firmaContexto } from '@/booking/mila-chat';
import { longDayIn, peopleIn } from '@/cart/lib/copy';
import { FlowStepper, type FlowStepBodies } from '@/components/reserva/FlowStepper';
import { TangolDateTimeBody, TangolPeopleBody } from '@/components/reserva/TangolSteps';
import { TangolDetailsBody } from '@/components/reserva/TangolDetails';
import { bookingFlow, bookingFlowUnicoOn } from '@/booking/lib/flow';
import { flowPage } from '@/booking/lib/flow-page';
import { tangolQuery, tangolSteps, type TangolStepsModel } from '@/booking/lib/tangol-steps';
import { tangolDetailsModel, type TangolDetailsModel } from '@/booking/lib/tangol-details';
import { loadTangolRates, tangolRatesDeps } from '@/booking/tangol-rates';
import { loadFx } from '@/trips/public-load';
import { summaryPriceText, summaryEquivalentText } from '@/booking/lib/tangol-money';
import type { FichaLang } from '@/ficha/lib/model';
import { advisorLinkView } from '@/ficha/lib/panel-view';
import { absoluteUrl } from '@/ficha/lib/trip-input';
import { conVuelta } from '@/ficha/lib/whatsapp-context';
import { readBooking } from '@/ficha/lib/readers/booking';
import { pageFlags } from '@/ficha/page';
import { loadTourFicha, tourFichaDeps } from '@/ficha/source-tour';

/**
 * REQ-10958 · Ola 8, paso de reserva único, PR 2: la página `/reservar/<slug>` tras `BOOKING_FLOW_UNICO_ENABLED`
 * ("true" en producción desde el 12-12-2026, REQ-11328; "false" = 404; "preview" = solo versiones sin tráfico). Orquesta y no calcula:
 * 1. la bandera y el host deciden si la página existe (`bookingFlowUnicoOn`);
 * 2. el modelo de la ficha sale de `loadTourFicha` (REQ-10844: esquema, mínimo de calidad; otro proveedor o tour
 *    retirado → 404), el lector de la página de reserva (`readBooking`, REQ-10826) y el plan del flujo (`bookingFlow`);
 * 3. `flowPage` arma los pasos, el actual y el resumen; los cuerpos de los pasos llegan registrados por props.
 * 4. REQ-10959 (PR 3): con canal `tangol-api`, las tarifas públicas se piden en vivo por la pasarela (caché corta,
 *    `loadTangolRates`) y `tangolSteps` arma «fecha y horario» y «personas»; si no cargan, no se registra ningún
 *    cuerpo y todo cae al asesor.
 * 5. REQ-10962 («tus datos»): con fecha, opción y total válidos, `tangolDetailsModel` arma el formulario del titular y
 *    los viajeros (G8 = B) con la leyenda de datos (G9 = B); se manda a `/api/tangol/compra`. Desde el 12-12-2026
 *    (REQ-11328) esto retiene la tarjeta y reserva con Tangol en real.
 * 6. REQ-11324: el FIX de Banxico (`loadFx`, la misma caché que la ficha) entra a `tangolSteps` para mostrar los precios
 *    en pesos finales con el 3 % (REQ-11211, opción A); si Banxico falla, `null` y se queda la moneda del proveedor.
 * Solo tours (`Tour`); los viajes de agencia y Big Bus (`Trip`) entran cuando su cuerpo exista.
 */
export const dynamic = 'force-dynamic';
// REQ-11937
const TITLE: Record<FichaLang, string> = { es: 'Reservar', en: 'Book', pt: 'Reservar', fr: 'Réserver', de: 'Buchen', it: 'Prenota' };
export async function generateMetadata() {
    const lang = await getRouteLanguage();
    return { title: (TITLE as Record<string, string>)[lang] ?? TITLE.es, robots: { index: false, follow: false } }; // REQ-12003
}

const BACK: Record<FichaLang, string> = { es: 'Volver a la ficha', en: 'Back to the experience', pt: 'Voltar à ficha', fr: 'Retour à la fiche', de: 'Zurück zur Übersicht', it: 'Torna alla scheda' };
const LANGS: readonly FichaLang[] = ['es', 'en', 'pt', 'fr', 'de', 'it'];

interface Props { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function ReservarPage({ params, searchParams }: Props) {
    const env = process.env as Record<string, string | undefined>;
    const h = await headers();
    if (!bookingFlowUnicoOn(env, h.get('host'))) notFound();

    const { slug } = await params;
    const query = (await searchParams) ?? {};
    const language = await getRouteLanguage();
    const lang = (LANGS as readonly string[]).includes(language) ? (language as FichaLang) : 'es';

    const deps = await tourFichaDeps();
    const { load, path } = await loadTourFicha(deps, slug, lang);
    if (!load.ok || !path) notFound();
    const f = load.ficha;

    const flags = pageFlags(env, h.get('host'));
    const read = readBooking(f, { path, flags: { bookings: flags.bookings, paidTours: flags.paidTours, directPurchase: flags.directPurchase }, query });
    const flow = bookingFlow({ provider: f.provider, booking: f.booking, price: f.price }, read.panel, { unified: true });
    const base = flowPage({ read, flow, lang, slug, query });
    const advisor = advisorLinkView(f, { whatsapp: env.WHATSAPP_NUMBER?.trim() || null, prefill: read.prefill, milaEnabled: flags.milaEnabled });

    // REQ-10959: pasos de Tangol con tarifas en vivo; sin tarifas, sin cuerpos (asesor).
    let bodies: FlowStepBodies = {};
    let tangol: TangolStepsModel | null = null;
    let tangolDetails: TangolDetailsModel | null = null;
    const externalId = Number(f.externalRef);
    const fx = flow.channel === 'tangol-api' ? await loadFx().catch(() => null) : null; // REQ-11324: un solo FIX para el encabezado y los pasos
    if (flow.channel === 'tangol-api' && Number.isInteger(externalId) && externalId > 0) {
        const rates = await loadTangolRates(externalId, await tangolRatesDeps(env));
        if (rates) {
            const now = deps.now();
            tangol = tangolSteps({ rates, today: now.toISOString().slice(0, 10), now, months: 6, lang, slug, query, ages: f.facts.ages, allowedAge: f.facts.allowedAge ?? null /* REQ-11775 */, prefill: { adults: read.prefill.adultos, children: read.prefill.ninos } /* REQ-11333: lo vacío no pisa la omisión */, fx, cancelHours: f.cancellation?.hours ?? null /* REQ-11725 */, cancelText: f.cancellation?.hours ? null : f.cancellation?.text ?? null /* REQ-11835 */ });
            // REQ-11334: la fecha con un solo horario avanza sola al paso «personas» (como los referentes).
            if (tangol.autoAdvanceHref && (query.paso ?? 'date-time') === 'date-time') redirect(tangol.autoAdvanceHref);
            // REQ-12284: enlace directo a un paso sin fecha elegida: se elige la fecha, no «ya no se ofrece».
            if ((query.paso === 'people' || query.paso === 'details') && !query.fecha) redirect(base.steps[0].href);
            tangolDetails = tangolDetailsModel({ tangol, lang, slug, query });
            bodies = { 'date-time': TangolDateTimeBody, people: TangolPeopleBody, details: TangolDetailsBody };
        }
    }
    // REQ-11324: el encabezado también en pesos finales («MXN $3,531 por persona»), como la ficha.
    const page = { ...base, summary: { ...base.summary, priceText: summaryPriceText(f.price, base.summary.priceText, fx, lang), priceNote: summaryEquivalentText(f.price, fx, lang) }, tangol, tangolDetails };

    // REQ-11764: la liga para volver a este paso, con lo elegido, viaja en el mensaje a Mila.
    const vuelta = tangol && absoluteUrl(env.SITE_URL ?? 'https://travelpuzzle.com.mx', `${base.steps[0].href.split('?')[0]}?${tangolQuery({ paso: base.current, date: tangol.date, option: tangol.option?.code ?? null, people: tangol.people })}`);
    const mila = advisor && vuelta ? { ...advisor, href: conVuelta(advisor.href, vuelta, lang) } : advisor;

    // REQ-11767: con la plática encendida, la tarjeta abre a Mila aquí mismo; WhatsApp queda como segunda salida.
    const secreto = env.MILA_AVISOS_SECRET;
    const contexto = milaContexto({ slug, paso: base.current, fecha: tangol?.date ?? null, opcion: tangol?.option ?? null, total: tangol?.quoteView?.total ?? null, personas: tangol?.people ?? null });
    const personas = tangol && base.current !== 'date-time' ? peopleIn(tangol.people.adults, tangol.people.children + tangol.people.infants, lang) : null;
    const ayuda = mila?.kind === 'mila' && secreto && milaChatOn(env, h.get('host'))
        ? <MilaChat copy={MILA_CHAT_COPY[lang]} whatsappHref={mila.href} compra={{ contexto, firma: await firmaContexto(secreto, contexto) }} resumen={[f.title, tangol?.date && longDayIn(tangol.date, lang), personas].filter(Boolean).join(' · ')} />
        : <MilaAcompana view={mila} lang={lang} />;

    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <main className="tp-dark py-8">
                <FlowStepper page={page} lang={lang} bodies={bodies} fallback={<AdvisorLink view={advisor} />} help={ayuda} backLabel={BACK[lang]} />
            </main>
            <SiteFooter {...siteFooterFromEnv(env)} />
        </div>
    );
}
