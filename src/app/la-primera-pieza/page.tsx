import type { Metadata } from 'next';
import Link from '@/components/i18n/LocalizedLink';
import { notFound } from 'next/navigation';
import { DestinationsLayout, Section } from '@/components/destinations/DestinationsLayout';
import { TourGrid } from '@/components/destinations/DestinationTourCard';
import { primeraPiezaPage } from '@/destinations/lib/page-model';
import { toMetadata } from '@/destinations/metadata';
import { getDestinations, primeraPiezaOn, siteUrl } from '@/destinations/server';
import { FromBlog } from '@/components/blog/FromBlog';
import { fromBlogPilares } from '@/blog/related-server';
import { BASE_FREE_NOTICE } from '@/tours/lib/notice';

export const dynamic = 'force-dynamic';

/** REQ-088 (revisión de diseño, 17-12-2026): la lista de 6 tarjetas por cada país queda oculta; true la regresa. */
const PRIMERA_PIEZA_GRUPOS_VISIBLE = false;

/** Con la bandera apagada no se publica nada (404 igual que cualquier otra). */
export async function generateMetadata(): Promise<Metadata> {
    if (!primeraPiezaOn()) return {};
    return toMetadata(primeraPiezaPage(await getDestinations(), siteUrl()).meta);
}

/** REQ-088: hub de la colección La Primera Pieza, free tours agrupados por país. Tras PRIMERA_PIEZA_ENABLED. */
export default async function PrimeraPiezaPage() {
    if (!primeraPiezaOn()) notFound();
    const p = primeraPiezaPage(await getDestinations(), siteUrl());
    return (
        <DestinationsLayout eyebrow="Colección de free tours" h1={p.h1} intro={BASE_FREE_NOTICE.es} crumbs={p.crumbs} featured={p.featured} jsonLd={p.jsonLd}>
            {p.groups.length === 0 && <p className="mt-10 text-[#C9D6F5]">Pronto verás aquí los free tours por país. Mientras, <Link href="/tours" className="text-[#7CC4FF] underline">busca tu experiencia</Link>.</p>}
            {/* REQ-11062: texto propio de Travel Puzzle (lo que se indexa); las tarjetas de los tours van con data-nosnippet. */}
            <section aria-labelledby="pieza-libre" className="mt-10 grid gap-6 md:grid-cols-3">
                {p.editorial.blocks.map((b, i) => (
                    <div key={b.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                        <h2 id={i === 0 ? 'pieza-libre' : undefined} className="font-display text-xl font-bold text-white">{b.title}</h2>
                        {b.body.map((t) => <p key={t} className="mt-3 text-sm leading-relaxed text-[#C9D6F5]">{t}</p>)}
                    </div>
                ))}
            </section>
            {/* REQ-088: destacados de todos los países y un índice de países con su total, como Civitatis y GYG. */}
            {p.destacados.length > 0 && (
                <Section title="Los más reservados" subtitle="Free tours con más reseñas de todos los destinos.">
                    <div data-nosnippet="">
                        <TourGrid tours={p.destacados} />
                    </div>
                </Section>
            )}
            {p.paises.length > 0 && (
                <Section title="Elige tu país" subtitle={`${p.paises.length} países con Pieza libre.`}>
                    <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {p.paises.map((x) => (
                            <li key={x.href}>
                                <Link href={x.href} className="flex min-h-11 items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm text-white hover:border-[#7CC4FF]/60">
                                    <span className="font-semibold">{x.country}</span>
                                    <span className="text-[#A9B6D6]">{x.total} {x.total === 1 ? 'free tour' : 'free tours'}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </Section>
            )}
            {PRIMERA_PIEZA_GRUPOS_VISIBLE && <div data-nosnippet="">
                {p.groups.map((g) => (
                    <Section key={g.href} title={g.country} subtitle={`${g.total} ${g.total === 1 ? 'free tour' : 'free tours'}`}>
                        <TourGrid tours={g.tours} />
                        <Link href={g.href} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[#7CC4FF] hover:underline">Ver {g.country} →</Link>
                    </Section>
                ))}
            </div>}
            <section aria-labelledby="faq-pieza" className="mt-14">
                <h2 id="faq-pieza" className="font-display text-2xl font-bold text-white">{p.editorial.faqTitle}</h2>
                <dl className="mt-5 divide-y divide-white/10">
                    {p.editorial.faq.map((x) => (
                        <div key={x.q} className="py-4">
                            <dt className="font-semibold text-white">{x.q}</dt>
                            <dd className="mt-1 text-sm text-[#C9D6F5]">{x.a}</dd>
                        </div>
                    ))}
                </dl>
            </section>
            {/* REQ-12050: la guía y los artículos de free tours. */}
            <FromBlog {...fromBlogPilares(['free-tours'], 'es')} lang="es" />
        </DestinationsLayout>
    );
}
