import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { loadTripBySlug } from '@/trips/public-load';
import { tripPath } from '@/trips/lib/public';
import { TripDetailView, tripMetadata } from '@/components/trips/TripDetailView';
import { leerPrellenado } from '@/agente/lib/catalogo';
import { headers } from 'next/headers';
import { routeLanguageState } from '@/i18n/server';
import { localeAlternates } from '@/i18n/lib/alternates';
import { ogLocale } from '@/i18n/lib/locales';
import { viajeLangs } from '@/seo/lib/sitemaps-viajes';
import { siteUrl } from '@/destinations/server';
import { tripUsesFichaUnica } from '@/ficha/page'; // REQ-10870
import { TripFichaUnica } from '@/components/trips/TripFichaUnica'; // REQ-10870

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ destino: string; slug: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { slug } = await params;
    const data = await loadTripBySlug(slug);
    if (!data) return {};
    const path = tripPath(data.trip);
    const base = await tripMetadata(data, path);
    const { lang, locked } = await routeLanguageState();
    if (!locked) return base;
    // REQ-12000: canonical, og:url y hreflang del idioma de la URL.
    const a = localeAlternates({ siteUrl: siteUrl(), path, lang, langs: viajeLangs(data.trip) });
    return { ...base, alternates: { canonical: a.canonical, ...(a.languages ? { languages: a.languages } : {}) }, openGraph: { ...base.openGraph, url: a.canonical, locale: ogLocale(lang) }, ...(a.index ? {} : { robots: { index: false, follow: true } }) };
}

/**
 * Ficha pública de un viaje propio o de agencia (punto 17, ola 2). El contenido vive en TripDetailView.
 * Con PRIMERA_PIEZA_ENABLED y la ciudad con slug, el middleware manda esta URL con 301 a /destinos (gate 4).
 */
export default async function TripPage({ params, searchParams }: Props) {
    const { destino, slug } = await params;
    const data = await loadTripBySlug(slug);
    if (!data) notFound();
    const path = tripPath(data.trip);
    if (path !== `/viajes/${destino}/${slug}`) permanentRedirect(path);
    // REQ-150: la liga del agente de WhatsApp llega con fecha y personas; solo se usan valores válidos.
    const query = (await searchParams) ?? {};
    // REQ-10870 (ola 7): plantilla única tras FICHA_UNICA_TRIP_ENABLED ("preview" solo en versiones sin tráfico); si el
    // modelo no se arma, la ficha de hoy. Apagar la bandera devuelve la plantilla de hoy.
    if (tripUsesFichaUnica(process.env as Record<string, string | undefined>, (await headers()).get('host'))) {
        const unica = await TripFichaUnica({ data, path, query });
        if (unica) return unica;
    }
    const prellenado = leerPrellenado(query);
    return <TripDetailView data={data} path={path} prellenado={prellenado} />;
}
