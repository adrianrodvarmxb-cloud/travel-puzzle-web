import type { Metadata } from 'next';
import Link from '@/components/i18n/LocalizedLink';
import { notFound } from 'next/navigation';
import { DestinationsLayout, Section } from '@/components/destinations/DestinationsLayout';
import { findCountry } from '@/destinations/lib/catalog';
import { countryPage, regionPage } from '@/destinations/lib/page-model';
import { regionBySlug, regionCopy, ALTO_IMPACTO_PATHS } from '@/destinations/lib/regiones'; // REQ-11609 REQ-11610
import { regionHub } from '@/destinations/lib/destinos-hub';
import { TopDestinations } from '@/components/destinations/hub/TopDestinations';
import { CountryGrid } from '@/components/destinations/hub/CountryGrid';
import { fromBlog, fromBlogPilares } from '@/blog/related-server';
import { toMetadata } from '@/destinations/metadata';
import { FromBlog } from '@/components/blog/FromBlog';
import { destinosLanguage, getDestinationsIn, primeraPiezaOn, siteUrl } from '@/destinations/server';
import { hubCopy } from '@/destinations/lib/hub-copy';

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
    const blog = fromBlog({ pais: (await params).pais }, lang); // REQ-11268
    return (
        <DestinationsLayout eyebrow={k.countryEyebrow} h1={p.h1} intro={k.countryIntro(country.name)} crumbs={p.crumbs} featured={p.featured} jsonLd={p.jsonLd}>
            <ul className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {p.cities.map((c) => (
                    <li key={c.href}>
                        <Link href={c.href} className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121D45] px-5 py-4 text-white hover:border-[#008DFF]/60">
                            <span className="font-display text-lg font-semibold">{c.name}</span>
                            <span className="text-right text-xs text-[#A9B6D6]">{k.countryCityTours(c.free, c.tours)}</span>
                        </Link>
                    </li>
                ))}
            </ul>
            <FromBlog cards={blog.cards} guide={blog.guide} lang={lang} />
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
            <FromBlog cards={blog.cards} guide={blog.guide} lang={lang} />
        </DestinationsLayout>
    );
}
