/**
 * REQ-10870 · Ola 7 (plan §7: «encendido en viajes y Big Bus»): la ficha de un viaje de agencia o de Big Bus con la
 * plantilla única de 21 bloques, montada por las dos rutas (`/viajes/...` y `/destinos/...`) cuando
 * `FICHA_UNICA_TRIP_ENABLED` lo pide (`tripUsesFichaUnica`). Compone, no calcula:
 * - el modelo y las vistas salen de `loadTripFichaPage` (REQ-10870 en `src/ficha/page.ts`) sobre el viaje YA leído por
 *   la ruta (sin segunda consulta); si el modelo no se arma, devuelve null y la ruta pinta `TripDetailView` como hoy;
 * - el JSON-LD es el mismo de hoy (`tripFichaLd`, REQ-576/577/581);
 * - los controles del panel llegan registrados (OCP, INC-020): «request-form» = calendario con precio por día
 *   (REQ-10863, tras TRIP_CALENDAR_ENABLED) + formulario de cotización de hoy; «purchase-box» = caja de Big Bus
 *   (REQ-3423) solo si el viaje tiene ciudad OCTO; sin control registrado, el asesor;
 * - bloque 19 con la franja de transporte de hoy (REQ-10752) y Kiwitaxi (REQ-10753);
 * - bloque 20 «Otras experiencias en la ciudad» con datos reales (REQ-10862) en la ciudad del catálogo del viaje
 *   (REQ-10872): la ruta de /destinos la pasa en `cityId`; la de /viajes no la tiene y se resuelve por nombre con la misma
 *   regla que /destinos y el mapa (`loadTripCityId`). Sin ciudad del catálogo o si la base falla, el bloque no sale.
 * - bloque 18 «Reseñas» solo con reseñas propias de Travel Puzzle (REQ-11406): de reservas pagadas del viaje, publicadas
 *   por el equipo y con permiso del viajero; sin ninguna, el bloque no sale (nada inventado).
 * Nunca pinta neto ni margen: todo viene del modelo público.
 */
import type React from 'react';
import { paisDirigido } from '@/geo/lib/no-dirigidos';
import { MobileBar } from '@/components/ficha/panel/MobileBar';
import { IrASolicitud } from '@/components/ficha/panel/IrASolicitud';
import { mobileBarView } from '@/ficha/lib/mobile-bar';
import { headers } from 'next/headers';
import { Navbar } from '@/components/layout';
import { SiteFooter } from '@/components/home/v2/SiteFooter';
import { JsonLd } from '@/components/destinations/JsonLd';
import { SectionBoundary } from '@/components/common/SectionBoundary';
import { FichaView, type FichaBlockViews } from '@/components/ficha/FichaView';
import { GuiaCiudadNota } from '@/components/ficha/blocks/GuiaCiudadNota'; // REQ-11913
import { guideNoteFor } from '@/destinations/guias';
import { PracticosMxNota } from '@/components/ficha/blocks/PracticosMxNota'; // REQ-11944
import { practicosMx } from '@/ficha/lib/practicos-mx';
import { FichaPanel } from '@/components/ficha/FichaPanel';
import { MilaChat } from '@/components/reserva/MilaChat';
import { milaArmaFicha } from '@/booking/mila-arma'; // REQ-11807
import { addLocator } from '@/cart/lib/add-request'; // REQ-11163
import { FichaMeetingMap } from '@/components/ficha/blocks/FichaMeetingMap';
import type { BookingControls } from '@/components/ficha/panel/BookingControl';
import { TripRequestForm } from '@/components/trips/TripRequestForm';
import { TripCalendarioSolicitud } from '@/components/trips/TripCalendarioSolicitud'; // REQ-11147
import { BigBusBuyBox } from '@/components/trips/BigBusBuyBox';
import { ProviderDateCalendar } from '@/components/tours/one/ProviderDateCalendar';
import { calendarViewFinal } from '@/ficha/lib/calendar-pesos'; // REQ-11458
import { porGrupo } from '@/trips/lib/pricing'; // REQ-11962
import { isTripCalendarEnabled, tripCalendar } from '@/trips/lib/trip-calendar'; // REQ-10863
import { bigBusRefForTrip } from '@/octo/lib/public-view';
import { bigBusOctoConfig } from '@/octo/lib/config';
import bigBusCities from '@/octo/data/bigbus-ciudades.json';
import { policyLines, policySummary, policyText, politicaConRespaldo } from '@/trips/lib/cancel-policy';
import { bookingSteps, isCardHoldEnabled } from '@/trips/lib/booking-steps';
import { tripCopy } from '@/trips/lib/copy';
import { localized } from '@/trips/lib/translation';
import { fichaJsonLd } from '@/seo/lib/ficha-ld';
import { tripFichaLd } from '@/trips/ficha-ld';
import { contactFromEnv } from '@/booking/tour-summary';
import { isHelpVisible } from '@/help/lib/faq';
import { getRouteLanguage } from '@/i18n/server';
import { loadTripFichaPage } from '@/ficha/page';
import type { FichaLang } from '@/ficha/lib/model';
import { leerPrefill } from '@/ficha/lib/prefill';
import type { TripData } from '@/components/trips/TripDetailView';
import { transportForPlace } from '@/trips/cross-sell';
import { esHopOn, leerTripCard, opcionesDeMarca } from '@/trips/lib/equivalentes'; // REQ-11674, REQ-11715
import { OpcionesDeMarca } from './OpcionesDeMarca'; // REQ-11715
import { crossSellDeps } from '@/trips/cross-sell-deps';
import { nearbyUnifiedEnabled } from '@/geo/lib/near';
import { transferCard, transferCardEnabled } from '@/trips/lib/transfer-card';
import { loadOtherExperiences, cachedOtherExperiencesDeps } from '@/ficha/others'; // REQ-10862
import { loadTripCityId, tripCityDeps } from '@/ficha/trip-city'; // REQ-10872
import { paidInRecommendations } from '@/booking/lib/flags'; // REQ-014
import { addonsPickOn } from '@/trips/lib/addon-pick'; // REQ-11226
import { isSpecialDay, markSpecialDays } from '@/trips/lib/special-days'; // REQ-11228
import { loadTripReviews } from '@/reviews/trip'; // REQ-11406
import { tripReviewDeps } from '@/reviews/trip-deps'; // REQ-11406

export type TripQuery = Record<string, string | string[] | undefined>;

export interface TripFichaUnicaProps {
    data: TripData;
    path: string;
    query: TripQuery;
    /** REQ-10872: ciudad del catálogo ya conocida por la ruta (/destinos); sin ella se resuelve por nombre. */
    cityId?: number | null;
    /** REQ-11756: migas de /destinos (la ciudad del catálogo, no la del texto del viaje, que podía dar 404). */
    crumbs?: { name: string; href: string }[];
    /** REQ-11756: cambia /viajes/… por su ficha de /destinos, sin 301. */
    finTrip?: <T extends { path: string }>(t: T) => T;
    /** REQ-11731: enlaces a las atracciones que visita, antes del pie. */
    nav?: React.ReactNode;
}

/** La ficha con la plantilla única, o null para que la ruta pinte la de hoy. */
// REQ-10870
export async function TripFichaUnica({ data, path, query, cityId, crumbs, finTrip = (t) => t, nav }: TripFichaUnicaProps): Promise<React.ReactElement | null> {
    const { trip, translations: tr, fx } = data;
    const lang = await getRouteLanguage();
    const fichaLang = (['es', 'en', 'pt', 'fr', 'de', 'it'].includes(lang) ? lang : 'es') as FichaLang;
    const guiaNota = guideNoteFor(path, lang); // REQ-11913
    const env = process.env as Record<string, string | undefined>;
    const h = await headers();
    const c = tripCopy(lang);
    const L = (key: string, es: string) => localized(tr, lang, key, es);
    // REQ-005/006, REQ-10752: la franja de transporte de hoy (misma regla que la ficha de tours); si falla, el bloque no sale.
    const place = { city: trip.cities[0] ?? null, country: trip.countries[0] ?? null };
    const practicos = trip.countries.length === 1 ? practicosMx(trip.countries[0], place.city, lang) : null; // REQ-11944: con varios países no hay un solo dato
    const point = trip.meetingPoints.find((p) => typeof p.lat === 'number' && typeof p.lng === 'number');
    // REQ-11715: las demás opciones de la misma marca (Big Bus, Tootbus) en la ciudad; van en el panel y no como complemento.
    const marca = trip.kind === 'transporte'
        ? await crossSellDeps().tripCards(lang).then((cards) => opcionesDeMarca(cards.filter((t) => t.kind === 'transporte').map(finTrip), trip.id, leerTripCard))
            .catch((e) => { console.error('[viajes] opciones de la marca:', (e as Error).message); return null; })
        : null;
    const transport = await transportForPlace(place, lang, crossSellDeps(), { unified: nearbyUnifiedEnabled(env), origin: { point: point ? { lat: point.lat as number, lng: point.lng as number } : null, provider: null },
        equivalentOf: { proveedor: (trip as { agencyId?: string | null }).agencyId ?? null, hopOn: esHopOn([trip.titleEs, trip.summaryEs]) } }) // REQ-11674
        .then((items) => items.filter((i) => i.id !== trip.id && !marca?.opciones.some((o) => o.id === i.id)).map(finTrip))
        .catch((e) => { console.error('[viajes] venta cruzada:', (e as Error).message); return []; });
    // REQ-10753: tarjeta de Kiwitaxi (nunca en FREETOUR; aquí el viaje es propio o de agencia).
    const kiwitaxi = transferCard({ cityName: place.city, tourId: trip.id, provider: 'propios', lang, enabled: transferCardEnabled(env) });
    // REQ-10872: la ciudad del catálogo del viaje (la de la ruta de /destinos, o por nombre con la regla de /destinos y el mapa).
    const catalogCityId = cityId ?? await loadTripCityId(await tripCityDeps(), trip)
        .catch((e) => { console.error('[viajes] ciudad del viaje:', (e as Error).message); return null; });
    // REQ-10862: «Otras experiencias en la ciudad» (bloque 20) desde la base; sin ciudad o si falla, el bloque no sale y la ficha sigue (regla 7).
    const others = catalogCityId === null || catalogCityId === undefined
        ? null
        : await loadOtherExperiences(await cachedOtherExperiencesDeps(), { cityId: catalogCityId, excludeId: trip.id, lang: fichaLang, includePaid: paidInRecommendations(env), rates: fx })
            .catch((e) => { console.error('[viajes] otras experiencias:', (e as Error).message); return null; });
    // REQ-11406: reseñas propias del viaje (bloque 18); si la base falla, sin reseñas y la ficha sigue (regla 7).
    const reviews = await loadTripReviews(trip.id, tripReviewDeps())
        .catch((e) => { console.error('[viajes] reseñas propias:', (e as Error).message); return { items: [], total: 0 }; });
    const unica = await loadTripFichaPage(
        { tripBySlug: async () => ({ trip, translations: tr, agencyName: data.agencyName }), env, now: () => new Date(), log: (e) => console.warn(`[ficha] viaje descartado (${e.kind}):`, e.reason) },
        trip.slug, fichaLang,
        { query, reviews, fx, visitorCountry: paisDirigido(h.get('cf-ipcountry')) /* REQ-11566 */, transport, kiwitaxi, others, host: h.get('host') /* REQ-11163 */, cityName: crumbs?.at(-2)?.name /* REQ-12362 */ },
    ).catch((e) => { console.error('[viajes] ficha única:', (e as Error).message); return null; });
    if (!unica) return null;

    // Mismo marcado que la ficha de hoy (REQ-576/577/581).
    const ld = tripFichaLd({ data, path, lang, env });
    // REQ-10863: calendario con precio por día, tras TRIP_CALENDAR_ENABLED; sin un solo día, null (nunca un calendario vacío).
    // REQ-11226 / REQ-11228: con FICHA_ADDONS_ENABLED ("panel"/"panel-preview"), puntito en los días con recargo o adicional especial y adicionales en el panel.
    const conAdicionales = addonsPickOn(env.FICHA_ADDONS_ENABLED, h.get('host'));
    const calendario = isTripCalendarEnabled(env.TRIP_CALENDAR_ENABLED)
        ? (() => {
            const cal = tripCalendar({ availability: trip.availability, options: trip.options, currency: trip.currency, minNoticeHours: trip.minNoticeHours, porGrupo: porGrupo(trip.priceNote) }, { today: new Date().toISOString().slice(0, 10), months: 6 });
            if (!cal) return null;
            const vista = calendarViewFinal(cal, fx, lang, new Set((trip.options ?? []).map((o) => o.adult)).size > 1 /* REQ-12351 */); // REQ-11458: pesos finales y moneda del proveedor
            return conAdicionales ? markSpecialDays(vista, (d) => isSpecialDay(d, trip), lang) : vista;
        })()
        : null;
    // REQ-040 / REQ-059: la política se acepta al enviar y «Cómo funciona tu reserva» solo promete lo que existe (como hoy).
    const policy = policyText(policySummary(politicaConRespaldo(trip.cancellation, { tripId: trip.id, agencyId: (trip as { agencyId?: string | null }).agencyId ?? null })) /* REQ-11465 */, c);
    const steps = bookingSteps(lang, { cardHold: isCardHoldEnabled(env.STRIPE_HOLD_ENABLED) });
    const cancel = policyLines(politicaConRespaldo(trip.cancellation, { tripId: trip.id, agencyId: (trip as { agencyId?: string | null }).agencyId ?? null }), c, lang) /* REQ-11465 */; // REQ-11331: con nota del proveedor, la nota en el idioma del visitante
    // REQ-10820: lo que la URL trae y es válido para esta ficha (fecha, personas, opción).
    const prellenado = leerPrefill(query, unica.ficha);
    // REQ-3423: compra directa de Big Bus solo con BIGBUS_OCTO_ENABLED y ciudad OCTO; sin ella, el panel cae al asesor (INC-020).
    const bigBusRef = bigBusOctoConfig(env, h.get('host')) ? bigBusRefForTrip(trip.id, Object.keys(bigBusCities).filter((k) => !k.startsWith('_')), trip.code, bigBusCities._codigos) : null;
    const form = {
        tripId: trip.id, custom: trip.kind === 'personalizado', currency: trip.currency, lang, returnPath: path,
        options: trip.options.map((o) => ({ ...o, name: L(`options.${o.id}.name`, o.name) })), availability: trip.availability,
        minNoticeHours: trip.minNoticeHours, hotelPickup: trip.hotelPickup, policy,
        policyItems: cancel, policyTitle: c.cancellation, closeLabel: 'OK', bookTitle: steps.formTitle, bookNote: steps.formNote, prellenado,
        rates: fx, cardHold: isCardHoldEnabled(env.STRIPE_HOLD_ENABLED), // REQ-11374
        porGrupo: porGrupo(trip.priceNote), // REQ-11962
        // REQ-11223 / REQ-11226: los adicionales del proveedor se eligen en el panel solo con FICHA_ADDONS_ENABLED ("panel"/"panel-preview").
        ...(conAdicionales && trip.extras.length > 0
            ? { addons: { extras: trip.extras, durationDays: trip.durationDays, texts: trip.extras.map((x, i) => ({ name: L(`extras.${i}.name`, x.name), condition: x.condition ? L(`extras.${i}.condition`, x.condition) : null })) } }
            : {}),
    };
    const controls: BookingControls = {
        'request-form': () => (
            <div className="space-y-5" data-control-viaje="cotizacion">
                {marca && <OpcionesDeMarca marca={marca.marca} opciones={marca.opciones} actual={trip.id} lang={lang} />}
                {/* REQ-3423: el viaje en modo cotización lleva la caja de Big Bus encima de la solicitud (solo si la API la ofrece). */}
                {bigBusRef && <SectionBoundary name="compra-bigbus"><BigBusBuyBox cityRef={bigBusRef} lang={lang} today={new Date().toISOString().slice(0, 10)} /></SectionBoundary>}
                {calendario && <IrASolicitud cta={mobileBarView(unica!.page.panel, unica!.ficha.lang)?.cta ?? steps.formTitle} />}{/* REQ-10928 */}
                {calendario && trip.kind !== 'personalizado' ? (
                    // REQ-11147: un clic en el calendario llena la fecha de la solicitud.
                    <SectionBoundary name="calendario-viaje">
                        <TripCalendarioSolicitud calendario={calendario} form={form} />
                    </SectionBoundary>
                ) : (
                    <>
                        {calendario && (
                            <SectionBoundary name="calendario-viaje">
                                <div data-calendario-viaje="true"><ProviderDateCalendar view={calendario} /></div>
                            </SectionBoundary>
                        )}
                        <TripRequestForm {...form} />
                    </>
                )}
            </div>
        ),
        ...(bigBusRef ? { 'purchase-box': () => <SectionBoundary name="compra-bigbus">{marca && <OpcionesDeMarca marca={marca.marca} opciones={marca.opciones} actual={trip.id} lang={lang} />}<BigBusBuyBox cityRef={bigBusRef} lang={lang} today={new Date().toISOString().slice(0, 10)} /></SectionBoundary> } : {}),
    };
    // REQ-10860: el mapa del punto de encuentro como children del bloque 11.
    const punto = unica.page.views['punto-de-encuentro'];
    const views: FichaBlockViews = {
        ...unica.page.views,
        ...(punto ? { 'punto-de-encuentro': { ...punto, children: <FichaMeetingMap view={punto.view} label={punto.text.heading} /> } } : {}),
        ...(crumbs ? { migas: { items: crumbs } } : {}), // REQ-11756
    };
    const contact = contactFromEnv(env);
    const arma = await milaArmaFicha({ ficha: unica.ficha, slug: trip.slug, query, ayuda: unica.page.panel.advisor, env, host: h.get('host') });
    const mila = arma ? <MilaChat boton {...arma} /> : undefined;
    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <JsonLd data={[fichaJsonLd(ld.ficha)]} />
            <main className="tp-dark pt-8" data-plantilla="unica" data-viaje={trip.code}>
                <FichaView
                    trasDescripcion={<>{guiaNota && <GuiaCiudadNota {...guiaNota} />}{practicos && <PracticosMxNota {...practicos} />}</>}
                    order={unica.page.order}
                    views={views}
                    enrichment={true}
                    panel={<FichaPanel panel={unica.page.panel} lang={unica.ficha.lang} controls={controls} cart={addLocator('viaje', trip.slug, unica.ficha.lang) ?? undefined /* REQ-11163 */} viaje={form.custom ? undefined : form /* REQ-11723 */} mila={mila} />}
                    mobileAdd={mila} // REQ-11807: en celular el panel queda al fondo
                    panelOnMobile // el panel va debajo del contenido en celular; la barra fija (REQ-10910) lleva a él
                    mobileBar={<MobileBar view={mobileBarView(unica.page.panel, unica.ficha.lang)} />}
                />
            </main>
            {nav}
            <SiteFooter contact={{ whatsapp: contact.whatsapp, email: env.EMAIL_REPLY_TO, socials: contact.socials }} helpEnabled={isHelpVisible(env.BOOKINGS_ENABLED)} />
        </div>
    );
}
