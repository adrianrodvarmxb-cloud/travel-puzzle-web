import { DestinationsLayout, Section } from './DestinationsLayout';
import { TourGrid } from './DestinationTourCard';
import { findCity } from '@/destinations/lib/catalog';
import { atraccionEn, type AtraccionPagina } from '@/destinations/lib/atracciones';
import { atraccionPage } from '@/destinations/lib/page-model';
import { hubCopy } from '@/destinations/lib/hub-copy';
import { getDestinations, getDestinationsIn, siteUrl } from '@/destinations/server';
import { loadFx } from '@/trips/public-load';
import type { SupportedLanguage } from '@/types';

type Lugar = { country: string; city: string };

/** REQ-11579: la atracción de esa URL si hoy tiene 3 o más tours; null = 404. Sale del árbol en caché, sin consultas nuevas. */
export async function atraccionDe({ pais, ciudad, slug }: { pais: string; ciudad: string; slug: string }, lang: SupportedLanguage): Promise<{ pagina: AtraccionPagina; lugar: Lugar } | null> {
    const pagina = atraccionEn(await getDestinations(), pais, ciudad, slug);
    if (!pagina) return null;
    const local = findCity(await getDestinationsIn(lang), pais, ciudad);
    return { pagina, lugar: { country: local?.country.name ?? pagina.country.name, city: local?.city.name ?? pagina.city.name } };
}

/** REQ-11579: todos los tours de una atracción, con costo primero (REQ-11218) y Pieza libre después. */
export async function AtraccionView({ pagina, lugar, lang }: { pagina: AtraccionPagina; lugar: Lugar; lang: SupportedLanguage }) {
    const p = atraccionPage(pagina, lugar, siteUrl(), lang);
    const k = hubCopy(lang);
    const rates = await loadFx().catch(() => null);
    return (
        <DestinationsLayout eyebrow={`${lugar.city}, ${lugar.country}`} h1={p.h1} intro={p.intro} crumbs={p.crumbs} featured={null} jsonLd={p.jsonLd}>
            {p.conCosto.length > 0 && (
                <Section id="tours" title={k.toursSection}>
                    <TourGrid tours={p.conCosto} rates={rates} lang={lang} />
                </Section>
            )}
            {p.libres.length > 0 && (
                <Section id="free-tours" title={k.freeHeading(lugar.city)} subtitle={k.freeSubtitle}>
                    <div data-nosnippet="">{/* REQ-11063: igual que en la ciudad */}
                        <TourGrid tours={p.libres} lang={lang} />
                    </div>
                </Section>
            )}
        </DestinationsLayout>
    );
}
