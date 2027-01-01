import { sellerFor } from "@/ficha/lib/operator";
import { paisDirigido } from '@/geo/lib/no-dirigidos';
import { publicRating } from "@/ficha/lib/rating-visibility"; // REQ-10652
import { taxonomyLabelsEnabled } from '@/taxonomy/lib/copy';
import { taxonomyBlockEnabled } from '@/taxonomy/lib/block';
import type { Metadata } from 'next';
import { fromBlog } from '@/blog/related-server';
import { enlaceFreeTours } from '@/destinations/lib/pieza-libre-copy';
import { notFound, permanentRedirect, unstable_rethrow } from 'next/navigation';
// REQ-11396: la ficha vieja se pide solo cuando se pinta (antes bajaba en toda ficha de /destinos).
import { TourDetailClientLazy as TourDetailClient } from '@/components/tours/one/TourDetailClientLazy';
import { SiteFooter } from '@/components/home/v2/SiteFooter';
import { siteFooterFromEnv } from '@/layout/lib/site-footer';
import { Breadcrumbs } from '@/components/destinations/Breadcrumbs';
import { JsonLd } from '@/components/destinations/JsonLd';
import { TripDetailView, tripMetadata } from '@/components/trips/TripDetailView';
import { descripcionPropia, leerD1 } from '@/seo/descripcion-ficha';
import { descripcionLarga } from '@/seo/descripcion-larga-ficha'; // REQ-11702
import { descripcionParaFicha, largasEncendidas } from '@/seo/lib/descripcion-larga'; // REQ-11702
import { allTours, fichaAunEnUnida, fichaTours, findCity, type CityNode, type CountryNode } from '@/destinations/lib/catalog';
import { canonicalHrefs } from '@/seo/lib/itemlist'; // REQ-11756
import { withFinalTripPath } from '@/tours/lib/card-sources';
import { tourPage } from '@/destinations/lib/page-model';
import { toMetadata } from '@/destinations/metadata';
import { destinosLanguage, fichaEnCiudadUnida, getDestinations, getDestinationsIn, primeraPiezaOn, siteUrl } from '@/destinations/server';
import type { SupportedLanguage } from '@/types';
import { tagProviderReviews } from '@/ficha/lib/closing-view';
import { loadTourDetailProps } from '@/tours/detail-props';
import { isTravelerFavorite } from '@/tours/lib/favorite';
import { tourPriceLabel } from '@/tours/lib/price-label';
import { cupoDelGrupo } from '@/tangol/lib/por-grupo';
import { loadTripBySlug, loadFx } from '@/trips/public-load';
import { localized } from '@/trips/lib/translation';
import { getRouteLanguage } from '@/i18n/server';
import { metaDetailFor } from '@/destinations/meta-detail'; // REQ-11032
import { leerPrellenado } from '@/agente/lib/catalogo';
import { guideLanguagesLabel } from '@/seo/lib/ficha-ld';
import { filtersCopy } from '@/tours/lib/filters-copy';
import { loadProviderAvailability } from '@/tours/availability';
import { availabilityDeps } from '@/tours/availability-deps';
import { isProviderCalendarEnabled } from '@/tours/lib/provider-availability';
import { calendarView } from '@/tours/lib/calendar-view';
import { loadFichaMap } from '@/map/ficha-map'; // REQ-10736
import { getPrisma } from '@/lib/prisma';
import { headers } from 'next/headers';
import { FichaView, type FichaBlockViews } from '@/components/ficha/FichaView'; // REQ-10859
import { GuiaCiudadNota } from '@/components/ficha/blocks/GuiaCiudadNota'; // REQ-11913
import { guideNoteFor } from '@/destinations/guias';
import { PracticosMxNota } from '@/components/ficha/blocks/PracticosMxNota'; // REQ-11944
import { practicosMx } from '@/ficha/lib/practicos-mx';
import { Navbar } from '@/components/layout/Navbar';
import { FichaMobileAdd, FichaPanel } from '@/components/ficha/FichaPanel';
import { MilaChat } from '@/components/reserva/MilaChat';
import { milaArmaFicha } from '@/booking/mila-arma'; // REQ-11807
import { addLocator } from '@/cart/lib/add-request'; // REQ-11163
import { fichaControls } from '@/components/ficha/panel/controls'; // REQ-10925
import { bookingFlowUnicoOn } from '@/booking/lib/flow'; // REQ-11326
import { mobileBooking } from '@/ficha/lib/mobile-booking'; // REQ-11159
import { FichaMeetingMap } from '@/components/ficha/blocks/FichaMeetingMap'; // REQ-10860
import { TourMobileBar } from '@/components/tours/one/TourMobileBar';
import { loadTourFichaPage, tourUsesFichaUnica, tripUsesFichaUnica } from '@/ficha/page';
import { TripFichaUnica } from '@/components/trips/TripFichaUnica'; // REQ-10870
import { tourFichaDeps } from '@/ficha/source-tour';
import { loadOtherExperiences, cachedOtherExperiencesDeps } from '@/ficha/others'; // REQ-10862
import { paidInRecommendations } from '@/booking/lib/flags'; // REQ-014
import { localCurrencyOn } from '@/ficha/lib/flags'; // REQ-10893
import { AtraccionesNav } from '@/components/destinations/AtraccionesNav'; // REQ-11731
import { lugaresDeLaFicha } from '@/destinations/lib/atracciones';
import { AtraccionView, atraccionDe } from '@/components/destinations/AtraccionView'; // REQ-11579
import { atraccionPage } from '@/destinations/lib/page-model';
import type { FichaLang } from '@/ficha/lib/model';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ pais: string; ciudad: string; slug: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> };

/** El tour (o viaje propio) de esta ciudad con ese slug. Un tour de FREETOUR gana si un viaje propio usa el mismo slug. */
// REQ-665: el árbol en el idioma de la página (mismos slugs y href en todos los idiomas).
async function resolve(params: Props['params'], lang: SupportedLanguage): Promise<{ country: CountryNode; city: CityNode; tour: ReturnType<typeof allTours>[number]; tree: CountryNode[] } | null> {
    const { pais, ciudad, slug } = await params;
    const tree = await getDestinationsIn(lang);
    const hit = findCity(tree, pais, ciudad);
    if (!hit) {
        const nueva = await fichaEnCiudadUnida(tree, pais, ciudad, slug); // REQ-12336
        if (nueva) {
            const { hreflang } = await destinosLanguage();
            permanentRedirect(hreflang && lang !== 'es' ? `/${lang}${nueva}` : nueva);
        }
        return null;
    }
    const href = `/destinos/${pais}/${ciudad}/${slug}`;
    const tour = fichaTours(hit.city).find((t) => t.href === href); // REQ-1262: también las experiencias en línea
    if (tour) return { ...hit, tour, tree };
    // REQ-1349: el viaje se lista aquí pero su URL canónica es la de su ciudad de inicio. Si el middleware no decidió
    // (D1 lenta, bandera), la ficha también manda ahí con 301; nunca se pinta una copia en otra URL.
    const canonical = hit.city.ownTrips.find((t) => t.href.endsWith(`/${slug}`));
    if (canonical) {
        const { hreflang } = await destinosLanguage();
        permanentRedirect(hreflang && lang !== 'es' ? `/${lang}${canonical.href}` : canonical.href);
    }
    const aun = fichaAunEnUnida(hit.country, hit.city, slug); // REQ-12336
    if (aun) return { country: hit.country, ...aun, tree };
    return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    if (!primeraPiezaOn()) return {};
    // REQ-667 (Gate 3): tourPage recibe el idioma de la URL (con la bandera apagada, español como hoy).
    const { lang, hreflang } = await destinosLanguage();
    const r = await resolve(params, lang);
    if (!r) {
        const a = await atraccionDe(await params, lang); // REQ-11579
        return a ? toMetadata(atraccionPage(a.pagina, a.lugar, siteUrl(), lang).meta, null, { hreflang }) : {};
    }
    // REQ-11032: resumen y punto de encuentro de la fila (lectura en caché) para el punto destacado de la description.
    const detail = r.tour.kind === 'own' ? null : await metaDetailFor(r.tour.id, lang);
    const meta = tourPage({ country: r.country, city: r.city, tour: r.tour, siteUrl: siteUrl(), lang, detail, labels: taxonomyLabelsEnabled(process.env as Record<string, string | undefined>), rates: r.tour.kind === 'own' ? null : await loadFx().catch(() => null) /* REQ-11211 */ }).meta;
    if (r.tour.kind === 'own') {
        const data = await loadTripBySlug((await params).slug);
        if (!data) return {};
        const base = await tripMetadata(data, r.tour.href);
        // REQ-660…662: canonical del idioma y hreflang solo con la bandera; sin ella, como antes.
        if (!hreflang) return { ...base, ...(meta.index ? {} : { robots: { index: false, follow: true } }) /* REQ-11753 */ };
        const m = toMetadata(meta, null, { hreflang });
        return { ...base, alternates: m.alternates, openGraph: { ...base.openGraph, url: meta.canonical, locale: m.openGraph?.locale }, ...(meta.index ? {} : { robots: { index: false, follow: true } }) };
    }
    // REQ-11519: la description propia de la ficha (cron de Workers AI) si ya existe en este idioma; si no, la de siempre.
    const propia = await descripcionPropia(r.tour.id, lang, leerD1);
    // T5 (G-T9, REQ-416): title y descripción por formato con TAXONOMY_LABELS_ENABLED.
    return toMetadata(propia ? { ...meta, description: propia } : meta, r.tour.image, { hreflang });
}

/**
 * REQ-088 / REQ-094…098 / REQ-100: ficha bajo /destinos. Reutiliza la ficha de /tours/[id] (TourDetailClient):
 * H1 = título real, insignia fuera de la foto, aviso por evento y «Operado por un guía local · {proveedor}».
 * Los viajes propios (gate 4) usan su ficha de siempre con URL canónica aquí. Un tour removed lo responde
 * el middleware con 410 antes de llegar aquí.
 */
export default async function DestinationTourPage({ params, searchParams }: Props) {
    if (!primeraPiezaOn()) notFound();
    const { lang } = await destinosLanguage();
    const r = await resolve(params, lang);
    if (!r) {
        const a = await atraccionDe(await params, lang); // REQ-11579
        if (!a) notFound();
        return <AtraccionView {...a} lang={lang} />;
    }
    const { country, city, tour } = r;
    const finTrip = withFinalTripPath(canonicalHrefs(r.tree)); // REQ-11756: el transporte enlaza su ficha de /destinos, sin 301
    // T5 (REQ-415, REQ-416, G-T9): etiqueta de formato y copy por formato, tras TAXONOMY_LABELS_ENABLED.
    const labels = taxonomyLabelsEnabled(process.env as Record<string, string | undefined>);
    // REQ-10686: bloque único de taxonomía (chips y marcado), tras TAXONOMY_BLOCK_ENABLED.
    const block = taxonomyBlockEnabled(process.env as Record<string, string | undefined>);
    const model = tourPage({ country, city, tour, siteUrl: siteUrl(), lang, labels, block }); // REQ-667

    // REQ-11731 REQ-11961: la ficha enlaza a las atracciones que visita y a las demás de su ciudad (mismo árbol en caché), sea viaje o tour.
    const lugares = await getDestinations()
        .then((arbol) => lugaresDeLaFicha(arbol, { pais: country.slug, ciudad: city.slug }, tour))
        .catch((e) => { console.error('[ficha] atracciones:', e); return []; });
    // REQ-11956: y a la guía pilar y al artículo de su ciudad. REQ-11958: un free tour, además a cómo funciona.
    const blog = fromBlog({ pais: country.slug, ciudad: city.slug }, lang);
    const guias = [...blog.guides, blog.propio, tour.isFreeTour ? enlaceFreeTours(lang) : null].filter((g) => g !== null);
    const nav = (lugares.length > 0 || guias.length > 0) && <div className="tp-dark flow-root"><div className="mx-auto max-w-6xl px-4 pb-10"><AtraccionesNav lugares={lugares} lang={lang} guias={guias} /></div></div>;

    if (tour.kind === 'own') {
        const data = await loadTripBySlug((await params).slug);
        if (!data) notFound();
        // REQ-12362: la miga del viaje en el idioma de la página (el árbol solo trae español e inglés).
        const miga = model.crumbs.at(-1);
        if (miga) {
            miga.name = localized(data.translations, lang, 'title', miga.name);
            // El JSON-LD ya se armó con el título en español: misma miga en los datos para Google.
            const ld = model.jsonLd.find((n) => (n as { '@type'?: string })['@type'] === 'BreadcrumbList') as { itemListElement?: { name: string }[] } | undefined;
            const ultima = ld?.itemListElement?.at(-1);
            if (ultima) ultima.name = miga.name;
        }
        // REQ-10870 (ola 7, plan §7: viajes y Big Bus): con FICHA_UNICA_TRIP_ENABLED ("true", o "preview" solo en versiones sin
        // tráfico) la ficha del viaje se pinta con la plantilla única; si el modelo no se arma, sigue la de hoy. Apagar la
        // bandera devuelve la plantilla de hoy.
        if (tripUsesFichaUnica(process.env as Record<string, string | undefined>, (await headers()).get('host'))) {
            // REQ-10872: la ciudad de la URL es la del catálogo (la de inicio, REQ-1349): el bloque 20 la usa sin otra consulta.
            const unica = await TripFichaUnica({ data, path: tour.href, query: (await searchParams) ?? {}, cityId: city.id, crumbs: model.crumbs, finTrip, nav });
            if (unica) return <>{/* REQ-576: migas de /destinos en el marcado; la plantilla única trae las suyas en el bloque 1. */}<JsonLd data={model.jsonLd.slice(1)} />{unica}</>;
        }
        return (
            <>
                {/* REQ-576: el nodo Product+TouristTrip del viaje lo pinta TripDetailView (también en /viajes); aquí van las migas. */}
                <JsonLd data={model.jsonLd.slice(1)} />
                <TripDetailView data={data} path={tour.href} breadcrumbs={<Breadcrumbs items={model.crumbs} />} nav={nav} prellenado={leerPrellenado((await searchParams) ?? {})} /* REQ-150 */ />
            </>
        );
    }

    try {
        const language = await getRouteLanguage();
        const [props, rates] = await Promise.all([loadTourDetailProps(tour.id, language), loadFx().catch(() => null)]);
        if (!props) notFound();
        // REQ-571…578: el marcado y los datos clave usan la fila del tour (moneda, proveedor, idiomas, salidas, punto de encuentro).
        const row = props.initialTourData as unknown as { providerId?: string; guideLanguages?: unknown; departureDates?: unknown; departuresSyncedAt?: Date | string | null; categoryId?: number; durationMinutes?: number | null } | null;
        const mp = props.initialTour?.meetingPoint as { title?: string; coordinates?: string } | undefined;
        const [lat, lng] = (mp?.coordinates ?? '').split(',').map((x) => Number(x.trim()));
        const full = tourPage({
            country, city, tour, siteUrl: siteUrl(), lang, labels, block, rates, /* REQ-11211 */ today: new Date().toISOString().slice(0, 10),
            detail: { providerId: row?.providerId, cancellationHours: props.practical?.conditions?.freeCancellation?.hours ?? null, /* REQ-10655 */ guideLanguages: row?.guideLanguages, departureDates: row?.departureDates, departuresSyncedAt: row?.departuresSyncedAt ?? null, categoryId: row?.categoryId, durationMinutes: row?.durationMinutes ?? null, images: props.initialTour?.images ?? null, /* REQ-820 */ brief: props.initialTour?.brief ?? null, /* REQ-11032 */
                price: props.initialTour?.price && props.initialTour.currency ? { amount: props.initialTour.price, currency: props.initialTour.currency } : null, /* REQ-12484 */
                meetingPoint: mp ? { title: mp.title, lat: Number.isFinite(lat) && Number.isFinite(lng) ? lat : null, lng: Number.isFinite(lat) && Number.isFinite(lng) ? lng : null } : null },
        });
        // REQ-578: el idioma del guía en el idioma de la página, calculado aquí (sin Intl en el cliente, INC-001).
        // REQ-588: con enriquecimiento, del servidor; en FREETOUR se pinta en el cliente (como antes del #204), con data-nosnippet.
        const guide = full.facts.guideLanguages ? guideLanguagesLabel(row?.guideLanguages, language) : [];
        // REQ-10651: la casilla Proveedor y la tarjeta lateral dicen la marca que vende; el operador va en «Opera en destino».
        // REQ-10995 (pedido de ficha D1): el título de Tangol ya llega normalizado desde `transformDBTourToUITour`.
        // REQ-11702 (decisión 1 del PO, 20-12-2026): la descripción larga propia, si existe, reemplaza la del proveedor en las dos plantillas.
        const larga = await descripcionLarga(tour.id, language, leerD1, largasEncendidas(process.env as Record<string, string | undefined>));
        const shownTour = props.initialTour ? { ...props.initialTour, provider: sellerFor(row?.providerId, props.initialTour.provider) ?? props.initialTour.provider, ...(larga ? { description: descripcionParaFicha(larga, props.initialTour.description) ?? props.initialTour.description } : {}) } : props.initialTour;
        const guideClientOnly = !full.enrichment ? { label: filtersCopy(language).language, codes: row?.guideLanguages ?? null } : null;
        // REQ-10859 (ola 7, plan §7: Tangol primero): con FICHA_UNICA_TANGOL_ENABLED ("true", o "preview" solo en versiones
        // sin tráfico) la ficha se pinta con la plantilla única de 21 bloques desde el modelo común; el JSON-LD es el mismo.
        // Si el modelo no se arma, sigue la plantilla de hoy. Apagar la bandera devuelve la plantilla de hoy.
        const envUnica = process.env as Record<string, string | undefined>;
        // REQ-1101 (D07): el mismo pie del home, una sola vez por ficha, en cualquiera de las dos plantillas.
        const footer = (
            <>
                {nav}
                <SiteFooter {...siteFooterFromEnv(envUnica)} />
            </>
        );
        const h = await headers();
        if (tourUsesFichaUnica(envUnica, row?.providerId, h.get('host'))) {
            const fichaLang = (['es', 'en', 'pt', 'fr', 'de', 'it'].includes(language) ? language : 'es') as FichaLang;
            // REQ-10862: «Otras experiencias en la ciudad» (bloque 20) desde la base; si falla, el bloque no sale y la ficha sigue (regla 7).
            const others = await loadOtherExperiences(await cachedOtherExperiencesDeps(), { cityId: city.id, excludeId: tour.id, lang: fichaLang, includePaid: paidInRecommendations(envUnica), rates, localCurrency: localCurrencyOn(envUnica) }) // REQ-10893
                .catch((e) => { console.error('[destinos] otras experiencias:', (e as Error).message); return null; });
            const unica = await loadTourFichaPage(await tourFichaDeps(), (await params).slug, fichaLang, {
                query: (await searchParams) ?? {},
                reviews: { items: tagProviderReviews(props.reviews ?? [], row?.providerId ?? tour.providerId), total: props.reviewsTotal ?? 0 }, // REQ-11080
                fx: rates,
                visitorCountry: paisDirigido(h.get('cf-ipcountry')) /* REQ-11566 */,
                transport: (props.crossSell?.items ?? []).map(finTrip), // REQ-10860: la franja de hoy (`transportForPlace`) alimenta el bloque 19
                kiwitaxi: props.transfer ?? null,
                others, // REQ-10862
                host: h.get('host'), // REQ-10973: con FICHA_UNICA_FREETOUR_ENABLED para este host se monta el adaptador de FREETOUR
                descripcionHtml: larga ? descripcionParaFicha(larga, null) : null, // REQ-11702
            }).catch((e) => { console.error('[destinos] ficha única:', (e as Error).message); return null; });
            if (unica) {
                // REQ-10860: el mapa del punto de encuentro (mismo mapa de cliente de hoy) va como children del bloque 11.
                const punto = unica.page.views['punto-de-encuentro'];
                const views: FichaBlockViews = punto
                    ? { ...unica.page.views, 'punto-de-encuentro': { ...punto, children: <FichaMeetingMap view={punto.view} label={punto.text.heading} /> } }
                    : unica.page.views;
                const controls = fichaControls(unica.ficha, { reserveFlowOn: bookingFlowUnicoOn(process.env as Record<string, string | undefined>, h.get('host')) }); // REQ-11326: botón «Reservar» de Tangol hacia /reservar
                const movil = mobileBooking(unica.page.panel.plan, controls); // REQ-11159
                const cart = addLocator('tour', (await params).slug, unica.ficha.lang) ?? undefined; // REQ-11163: «Agregar a mi viaje» al carrito en servidor
                const arma = await milaArmaFicha({ ficha: unica.ficha, slug: (await params).slug, query: (await searchParams) ?? {}, ayuda: unica.page.panel.advisor, env: envUnica, host: h.get('host') });
                const mila = arma && <MilaChat boton {...arma} />;
                const guiaNota = guideNoteFor(tour.href, language); // REQ-11913
                const practicos = practicosMx(country.iso2, city.name, language); // REQ-11944
                // Mismo marco que la ficha de hoy: barra de navegación y fondo oscuro (`tp-dark`), pie una sola vez.
                return (
                    <div className="min-h-screen bg-background">
                        <JsonLd data={full.jsonLd} />
                        <Navbar />
                        <main className="tp-dark pt-8">{/* REQ-11922 */}
                            <FichaView
                                order={unica.page.order}
                                views={views}
                                enrichment={full.enrichment}
                                trasDescripcion={<>{guiaNota && <GuiaCiudadNota {...guiaNota} />}{practicos && <PracticosMxNota {...practicos} />}</>}
                                panel={<FichaPanel panel={unica.page.panel} lang={unica.ficha.lang} controls={controls /* REQ-10925: calendario en vivo solo en FREETOUR */} cart={cart} mila={mila ?? undefined} />}
                                mobileAdd={movil.panelOnMobile ? mila /* REQ-11807: el panel queda al fondo; Mila se ve junto a la barra «Lo quiero» */ : <div className="space-y-4"><FichaMobileAdd panel={unica.page.panel} cart={cart} />{mila}</div>}
                                // REQ-11159: con el calendario de FREETOUR, el panel se pinta también en celular y la barra salta a
                                // `#disponibilidad`, como la plantilla vieja; sin calendario, el asesor (Tangol, REQ-10573; REQ-10860).
                                panelOnMobile={movil.panelOnMobile}
                                mobileBar={shownTour ? <TourMobileBar tour={shownTour} priceLabel={props.initialTour ? tourPriceLabel(props.initialTour.price, props.initialTour.currency, rates, language, { providerId: row?.providerId }) : null} mode={movil.barMode} whatsapp={props.whatsapp} desde={unica.page.panel.price?.desde} cupo={row?.providerId === 'tangol' ? cupoDelGrupo(Number((props.initialTourData as unknown as { externalId?: number } | null)?.externalId ?? 0)) : null} /> : undefined}
                            />
                        </main>
                        {footer}
                    </div>
                );
            }
        }
        // REQ-3468…REQ-3471: fechas y precios por día del proveedor, tras PROVIDER_CALENDAR_ENABLED.
        // Si la bandera está apagada, si el proveedor no da tarifas o si la llamada falla, queda en null y
        // la ficha se ve como hoy, con su precio «desde» (nunca un calendario vacío ni un precio inventado).
        const env = process.env as Record<string, string | undefined>;
        const calendario = isProviderCalendarEnabled(env.PROVIDER_CALENDAR_ENABLED)
            ? await loadProviderAvailability(
                {
                    providerId: row?.providerId ?? 'freetour',
                    externalId: Number((props.initialTourData as unknown as { externalId?: number } | null)?.externalId ?? 0),
                    departureDates: row?.departureDates,
                    fromPrice: props.initialTour ? { adult: props.initialTour.price, currency: props.initialTour.currency } : null,
                },
                { months: 6 },
                availabilityDeps(env, new Date().toISOString().slice(0, 10)),
            ).catch((e) => { console.error('[destinos] disponibilidad:', (e as Error).message); return null; })
            : null;
        // REQ-10736 (decisión 28): sin punto exacto y con ZONE_MAP_ENABLED, «Zona aproximada» en el centro de la ciudad (City.lat/lng).
        const fichaMap = await loadFichaMap({ prisma: getPrisma(), cityId: city.id, coords: mp?.coordinates, env }).catch(() => null);
        return (
            <>
                <JsonLd data={full.jsonLd} />
                <TourDetailClient
                    {...props}
                    fichaMap={fichaMap}
                    initialTour={shownTour}
                    priceLabel={props.initialTour ? tourPriceLabel(props.initialTour.price, props.initialTour.currency, rates, language, { providerId: row?.providerId }) : null}
                    providerCalendar={calendario ? calendarView(calendario, language) : null}
                    primeraPieza={{
                        crumbs: model.crumbs,
                        badge: model.badge,
                        notice: full.notice, // REQ-10655 (INC-023): el modelo completo conoce el plazo del proveedor
                        operatedBy: model.operatedBy,
                        isFreeTour: tour.isFreeTour,
                        favorite: isTravelerFavorite(publicRating(row?.providerId ?? tour.providerId, tour.rating, tour.reviews)), // REQ-10652
                        rates,
                        labels: model.labels,
                        facts: { duration: full.facts.duration, extra: guide.length ? [{ label: filtersCopy(language).language, value: guide.join(', ') }] : [], clientOnly: guideClientOnly },
                        enrichment: full.enrichment,
                        enBreve: full.enBreve,
                        facets: full.facets,
                    }}
                />
                {/* REQ-1101 (D07): el mismo pie del home que el resto del sitio (la ficha de viaje ya lo trae en TripDetailView). */}
                {footer}
            </>
        );
    } catch (error) {
        // INC-003 (regla 7): un fallo de la base no es "no existe"; va al aviso con Reintentar.
        unstable_rethrow(error);
        console.error('[destinos] ficha:', error);
        throw error;
    }
}
