import type { Metadata } from 'next';
import Link from '@/components/i18n/LocalizedLink';
import { notFound } from 'next/navigation';
import { DestinationsLayout, Section } from '@/components/destinations/DestinationsLayout';
import { findCountry } from '@/destinations/lib/catalog';
import { countryPage, regionPage } from '@/destinations/lib/page-model';
import { AtraccionesNav } from '@/components/destinations/AtraccionesNav';
import { regionBySlug, regionCopy, regionDePais, regionH1, regionPath, ALTO_IMPACTO_PATHS } from '@/destinations/lib/regiones'; // REQ-11609 REQ-11610
import { regionHub } from '@/destinations/lib/destinos-hub';
import { TopDestinations } from '@/components/destinations/hub/TopDestinations';
import { CountryGrid } from '@/components/destinations/hub/CountryGrid';
import { fromBlog, fromBlogPilares } from '@/blog/related-server';
import { toMetadata } from '@/destinations/metadata';
import { FromBlog } from '@/components/blog/FromBlog';
import { destinosLanguage, getDestinationsIn, primeraPiezaOn, siteUrl } from '@/destinations/server';
import { hubCopy } from '@/destinations/lib/hub-copy';
import { TourGrid } from '@/components/destinations/DestinationTourCard';
import { ciudadesPais, destacadasPais } from '@/destinations/lib/secciones'; // REQ-11736
import { seccionesCopy } from '@/destinations/lib/secciones-copy';
import { experiencesCount } from '@/tours/lib/catalog-name';
import { formatCount } from '@/home/lib/format';
import { loadFx } from '@/trips/public-load';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ pais: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    if (!primeraPiezaOn()) return {};
    const { lang, hreflang } = await destinosLanguage(); // REQ-660…665
    const region = regionBySlug((await params).pais); // REQ-11609
    if (region) return toMetadata(regionPage(await getDestinationsIn(lang), region, siteUrl(), lang).meta, null, { hreflang });
    const country = findCountry(await getDestinationsIn(lang), (await params).pais);
    return country ? toMetadata(countryPage(country, siteUrl(), lang).meta, null, { hreflang }) : {};
}

/** REQ-088 / REQ-091: el país con sus ciudades (generado desde los datos). Tras PRIMERA_PIEZA_ENABLED. */
export default async function CountryPage({ params }: Props) {
    if (!primeraPiezaOn()) notFound();
    const { lang } = await destinosLanguage();
    const k = hubCopy(lang);
    const region = regionBySlug((await params).pais);
    if (region) return <RegionView lang={lang} region={region} />; // REQ-11609
    const country = findCountry(await getDestinationsIn(lang), (await params).pais);
    if (!country) notFound();
    const p = countryPage(country, siteUrl(), lang);
    const c = seccionesCopy(lang);
    const { principales, resto } = ciudadesPais(country, lang);
    const destacadas = destacadasPais(country);
    const rates = await loadFx().catch(() => null); // como en la ciudad: sin tipo de cambio, el precio sale en la moneda del proveedor
    const blog = fromBlog({ pais: (await params).pais }, lang); // REQ-11268
    const zona = regionDePais(country.iso2); // REQ-11955
    return (
        <DestinationsLayout eyebrow={k.countryEyebrow} h1={p.h1} intro={k.countryIntro(country.name)} crumbs={p.crumbs} featured={p.featured} jsonLd={p.jsonLd}>
            {/* REQ-11736: ciudades con foto, experiencias y el resto de las ciudades como lista. */}
            <TopDestinations lang={lang} cities={principales} title={c.ciudades(country.name)} id="ciudades" />
            {destacadas.length > 0 && (
                <Section id="experiencias" title={c.destacadas(country.name)}>
                    <TourGrid tours={destacadas} rates={rates} lang={lang} />
                </Section>
            )}
            {resto.length > 0 && (
                <Section id="mas-ciudades" title={c.masCiudades(country.name)}>
                    <ul className="mt-4 grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-4">
                        {resto.map((x) => (
                            <li key={x.href} className="border-b border-white/10">
                                <Link href={x.href} className="flex min-h-14 flex-col justify-center py-2 text-white hover:text-[#7CC4FF]">
                                    <span className="font-semibold leading-snug">{x.name}</span>
                                    <span className="text-xs text-[#A9B6D6]">{experiencesCount(formatCount(x.tours, lang), lang)}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </Section>
            )}
            {zona && <AtraccionesNav lugares={[]} lang={lang} guias={[{ href: regionPath(zona), label: regionH1(zona, lang) }]} />}{/* REQ-11955 */}
            <FromBlog cards={blog.cards} guides={blog.guides} lang={lang} />
            {p.faq.length > 0 && ( // REQ-11577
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
            )}
        </DestinationsLayout>
    );
}

/** REQ-11609: «Viajes a {región} desde México»: destinos que sorprenden (REQ-11610), los más buscados, países y blog con imagen. */
async function RegionView({ lang, region }: { lang: Parameters<typeof regionPage>[3] & string; region: NonNullable<ReturnType<typeof regionBySlug>> }) {
    const tree = await getDestinationsIn(lang);
    const p = regionPage(tree, region, siteUrl(), lang);
    if (!p.meta.index) notFound();
    const hub = regionHub(tree, lang, region.continent, ALTO_IMPACTO_PATHS);
    const c = regionCopy(lang);
    const blog = fromBlogPilares(region.pillars, lang);
    return (
        <DestinationsLayout eyebrow={hubCopy(lang).destinos} h1={p.h1} intro={p.intro} crumbs={p.crumbs} featured={p.featured} jsonLd={p.jsonLd}>
            <TopDestinations lang={lang} cities={hub.sorprenden} title={c.sorprenden} sub={c.sorprendenSub} id="sorprenden" />
            <TopDestinations lang={lang} cities={hub.top} title={c.buscados} id="mas-buscados" />
            <CountryGrid lang={lang} title={c.paises} countries={hub.countries} />
            <FromBlog cards={blog.cards} guides={blog.guides} lang={lang} />
        </DestinationsLayout>
    );
}
