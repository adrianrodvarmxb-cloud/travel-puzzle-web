import { FromBlog } from '@/components/blog/FromBlog';
import { fromBlog } from '@/blog/related-server';
import { cityToursSection } from '@/destinations/lib/catalog'; // REQ-11116
import { isOrdenNoFreetourPrimero } from '@/tours/lib/orden-origen'; // REQ-11116
import { ToursByFormat } from '@/components/destinations/ToursByFormat';
import { cityFormatChips, taxonomyLabelsEnabled } from '@/taxonomy/lib/copy';
import { cityFreeExplainer, cityFreeIntro, enlaceFreeTours, freeSectionTitle } from '@/destinations/lib/pieza-libre-copy';
import type { Metadata } from 'next';
import Link from '@/components/i18n/LocalizedLink';
import { notFound } from 'next/navigation';
import { DestinationsLayout, Section } from '@/components/destinations/DestinationsLayout';
import { TourGrid } from '@/components/destinations/DestinationTourCard';
import { cityPage, cityTransportCards } from '@/destinations/lib/page-model';
import { toMetadata } from '@/destinations/metadata';
import { cityOrRedirect, destinosLanguage, getDestinations, primeraPiezaOn, siteUrl } from '@/destinations/server';
import { hubCopy } from '@/destinations/lib/hub-copy';
import { DEFAULT_REGISTRY, hubModel } from '@/companions/lib/registry';
import { contactFromEnv } from '@/booking/tour-summary';
import { trasladosMode } from '@/transfers/lib/page-mode';
import { PRIMERA_PIEZA_LABEL } from '@/tours/lib/menu';
import { providerCities, type TripCitiesDb } from '@/companions/load';
import { providerCitiesMemo } from '@/companions/cities-cache';
import { getD1, getPrisma } from '@/lib/prisma';
import { cityInLanguage } from '@/destinations/city-texts'; // REQ-11427 REQ-11528
import { transportCardIn } from '@/destinations/lib/transport-copy'; // REQ-11427 REQ-11528
import type { D1Read } from '@/destinations/repository';
import { loadFx } from '@/trips/public-load';
import { guideFor } from '@/destinations/guias';
import { guideIn } from '@/destinations/lib/guia';
import { CityGuideView } from '@/components/destinations/CityGuideView';
import { cityGuideArticleLd } from '@/seo/lib/guia-ld';
import { localizedUrl } from '@/i18n/lib/alternates';
import { AtraccionesNav } from '@/components/destinations/AtraccionesNav';
import { atracciones } from '@/destinations/lib/atracciones'; // REQ-11579
import { otrasCiudades, OTROS_VISIBLES, separarCircuitos, TOURS_VISIBLES, variadas } from '@/destinations/lib/secciones'; // REQ-11735
import { seccionesCopy } from '@/destinations/lib/secciones-copy';
import { unaTarjetaPorMarca } from '@/trips/lib/equivalentes'; // REQ-11715

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ pais: string; ciudad: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    if (!primeraPiezaOn()) return {};
    const { pais, ciudad } = await params;
    const { lang, hreflang } = await destinosLanguage(); // REQ-660…665
    const hit = await cityOrRedirect(pais, ciudad, lang, hreflang); // REQ-12335
    return hit ? toMetadata(cityPage(hit.country, hit.city, siteUrl(), lang).meta, null, { hreflang }) : {};
}

/**
 * REQ-088…091: la ciudad con Free tours (La Primera Pieza), Tours (incluye viajes propios, gate 4) y Traslados
 * (registro de complementos). Una ciudad sin tours da 404; la que no cumple la regla va con noindex.
 */
export default async function CityPage({ params }: Props) {
    if (!primeraPiezaOn()) notFound();
    const { pais, ciudad } = await params;
    const { lang, hreflang } = await destinosLanguage();
    const k = hubCopy(lang);
    const hit = await cityOrRedirect(pais, ciudad, lang, hreflang); // REQ-12335
    if (!hit) notFound();
    const { country } = hit;
    // REQ-11427 REQ-11528: en pt/fr/it/de, títulos y resúmenes guardados en ese idioma (caída al español); en es y en, igual que hoy.
    const city = await cityInLanguage(() => getD1() as unknown as D1Read, hit.city, lang);
    const p = cityPage(country, city, siteUrl(), lang);
    const env = process.env as Record<string, string | undefined>;
    // Solo lo que tiene forma real de pedirse en esta ciudad; con Traslados apagado, el traslado general no sale.
    // REQ-121: ciudades de los complementos en modo solicitud (Big Bus…) desde el gestor de viajes; si falla, lista vacía.
    const db: TripCitiesDb = { trip: { findMany: (args) => (getPrisma() as unknown as TripCitiesDb).trip.findMany(args) } };
    const requestCities = await Promise.all(DEFAULT_REGISTRY.filter((e) => e.adapter === 'request').map(async (e) => [e.id, await providerCities(db, e.provider, providerCitiesMemo) /* REQ-11454 */] as const));
    const groups = hubModel(DEFAULT_REGISTRY, { whatsapp: contactFromEnv(env).whatsapp, citiesByEntry: Object.fromEntries(requestCities) });
    const transport = cityTransportCards(groups, city.name, trasladosMode(env) !== 'hidden', city.transportTrips.length > 0).map((c) => transportCardIn(c, lang)); // REQ-11427 REQ-11528
    // REQ-172: el transporte (Big Bus…) no es un tour: city.ownTrips ya no lo trae; va en Traslados.
    // REQ-11116 (Regla A): con ORDEN_NO_FREETOUR_PRIMERO, en esta sección lo no FREETOUR primero (viajes incluidos).
    const tours = cityToursSection(city, isOrdenNoFreetourPrimero(env));
    const partes = separarCircuitos(tours); // REQ-11735: primero lo que se hace en la ciudad; los circuitos, en su sección
    const enCiudad = variadas(partes.tours);
    const s = seccionesCopy(lang);
    // REQ-170: tipo de cambio para el «aprox. MXN» de las tarjetas de pago; si falla, solo EUR.
    const rates = await loadFx().catch(() => null); // REQ-11458: también para viajes de agencia y Tangol (antes solo con tours de pago)
    // T5 (REQ-414, REQ-416): chips de formato e intro sin prometer «guías locales» a lo autoguiado, tras TAXONOMY_LABELS_ENABLED.
    // REQ-665: las etiquetas por formato (T5) solo existen en español; en otro idioma, las plantillas traducidas.
    const labels = taxonomyLabelsEnabled(env) && lang === 'es';
    const es = lang === 'es';
    const guiaRepo = guideFor(pais, ciudad); // REQ-1230
    // REQ-3336: la guía en el idioma de la página; en otro idioma nunca se muestra el texto en español.
    const guia = guiaRepo ? guideIn(guiaRepo, lang) : null;
    const lugares = atracciones(await getDestinations(), { pais, ciudad }); // REQ-11579: mismo árbol en caché, en español
    const blog = fromBlog({ pais, ciudad }, lang); // REQ-11268
    const freeTours = enlaceFreeTours(lang);
    const ciudades = otrasCiudades(country, city.id); // REQ-11960
    // REQ-11271: con guía publicada, un Article (author/publisher → #organization, about → el TouristDestination); sin guía, nada.
    const cityUrl = localizedUrl(siteUrl(), city.href, lang);
    const guiaLd = cityGuideArticleLd({ siteUrl: siteUrl(), cityUrl, destinationId: `${cityUrl}#destino`, guide: guia });
    return (
        <DestinationsLayout eyebrow={country.name} h1={p.h1} crumbs={p.crumbs} featured={p.featured} jsonLd={guiaLd ? [...p.jsonLd, guiaLd] : p.jsonLd}
            intro={[labels ? cityFreeIntro(city.name, city.freeTours.length, tours.length, tours.every((t) => t.guiaEnPersona !== false)) : es ? cityFreeIntro(city.name, city.freeTours.length, tours.length) : k.cityFreeIntro(city.name, city.freeTours.length, tours.length),
                partes.circuitos.length > 0 && enCiudad.length > 0 ? s.incluyeCircuitos(tours.length, partes.circuitos.length) : ''].filter(Boolean).join(' ') /* REQ-12463 */}>
            {/* REQ-11579: atracciones de la ciudad con 3 o más tours */}
            <AtraccionesNav lugares={lugares} lang={lang} />
            {/* REQ-11218: lo que tiene costo va antes que Pieza libre (revisión de diseño, 17-12-2026). */}
            {enCiudad.length > 0 && (
                <Section id="tours" title={k.toursSection} subtitle={k.toursSubtitle}>
                    {labels ? <ToursByFormat tours={enCiudad} chips={cityFormatChips(enCiudad)} rates={rates} limit={TOURS_VISIBLES} /> : <TourGrid tours={enCiudad} rates={rates} lang={lang} limit={TOURS_VISIBLES} />}
                </Section>
            )}
            {partes.circuitos.length > 0 && (
                <Section id="circuitos" title={s.circuitos(city.name)} subtitle={s.circuitosSub}>
                    <TourGrid tours={partes.circuitos} rates={rates} lang={lang} limit={OTROS_VISIBLES} />
                </Section>
            )}
            {city.freeTours.length > 0 && (
                <Section id="free-tours" title={es ? freeSectionTitle() : k.freeHeading(city.name)} subtitle={es ? k.freeSubtitle : k.freeLead}>{/* REQ-1329 */}
                    {/* REQ-11063: texto propio «Pieza libre en {ciudad}» (lo que se indexa); las tarjetas, con data-nosnippet. */}
                    {(() => { const x = cityFreeExplainer(city.name, lang); return (
                        <div className="mt-4 max-w-3xl">
                            <h3 className="font-display text-lg font-bold text-white">{x.title}</h3>
                            {x.body.map((t) => <p key={t} className="mt-2 text-sm leading-relaxed text-[#C9D6F5]">{t}</p>)}
                        </div>
                    ); })()}
                    <div data-nosnippet="">
                    <TourGrid tours={city.freeTours} lang={lang} limit={OTROS_VISIBLES} />
                    </div>
                    {freeTours && <Link href={freeTours.href} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[#7CC4FF] hover:underline">{freeTours.label} →</Link>}{/* REQ-11958 */}
                </Section>
            )}
            {(transport.length > 0 || city.transportTrips.length > 0) && (
                <Section id="traslados" title={k.transfersSection} subtitle={k.transfersSubtitle}>
                    {city.transportTrips.length > 0 && <TourGrid tours={unaTarjetaPorMarca(city.transportTrips, (t) => ({ ciudad: t.city, precio: t.ownPrice?.amount, moneda: t.ownPrice?.currency })) /* REQ-11715 */} lang={lang} />}
                    {transport.length > 0 && <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {transport.map((c) => (
                            <li key={c.id} className="flex flex-col rounded-2xl border border-white/10 bg-[#121D45] p-5 text-white">
                                <p className="font-display text-lg font-semibold">{c.title}</p>
                                <p className="mt-1 text-sm text-[#C9D6F5]">{c.description}</p>
                                <p className="mt-3 text-xs text-[#A9B6D6]">{c.chargedByLabel}{c.price ? ` · ${c.price}` : ''}</p>
                                {c.external ? (
                                    <a href={c.href} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 w-fit items-center rounded-full bg-tp-cta px-5 text-sm font-semibold text-white hover:bg-tp-cta-hover">{c.label}</a>
                                ) : (
                                    <Link href={c.href} className="mt-4 inline-flex min-h-11 w-fit items-center rounded-full bg-tp-cta px-5 text-sm font-semibold text-white hover:bg-tp-cta-hover">{c.label}</Link>
                                )}
                            </li>
                        ))}
                    </ul>}
                </Section>
            )}
            {/* REQ-1230: la guía propia del repo se pinta con sus enlaces y fuentes; si no hay, la de D1 como texto */}
            {guia ? (
                <Section id="guia" title={guia.titulo}>
                    <CityGuideView g={guia} />
                </Section>
            ) : !guiaRepo && city.guide && (
                <Section id="guia" title={k.guide(city.name)}>
                    <div className="mt-4 max-w-3xl whitespace-pre-line leading-relaxed text-[#D5DCEE]">{city.guide}</div>
                </Section>
            )}
            <FromBlog cards={blog.cards} guides={blog.guides} lang={lang} />
            {ciudades.length > 0 && (
                <Section id="mas-ciudades" title={s.masCiudades(country.name)}>{/* REQ-11960 */}
                    <AtraccionesNav lugares={[]} lang={lang} guias={ciudades} />
                </Section>
            )}
            <Section id="preguntas" title={k.faqTitle}>
                <dl className="mt-4 max-w-3xl space-y-5">
                    {p.faq.map((f) => (
                        <div key={f.q}>
                            <dt className="font-semibold text-white">{f.q}</dt>
                            <dd className="mt-1 text-[#C9D6F5]">{f.a}</dd>
                        </div>
                    ))}
                </dl>
            </Section>
        </DestinationsLayout>
    );
}
