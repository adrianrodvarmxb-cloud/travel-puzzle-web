import { FromBlog } from '@/components/blog/FromBlog';
import { fromBlog } from '@/blog/related-server';
import { guideFor } from '@/destinations/guias';
import { guideIn } from '@/destinations/lib/guia';
import { AtraccionesNav } from './AtraccionesNav';
import { DestinationsLayout, Section } from './DestinationsLayout';
import { TourGrid } from './DestinationTourCard';
import { findCity } from '@/destinations/lib/catalog';
import { atraccionEn, atracciones, type AtraccionPagina } from '@/destinations/lib/atracciones';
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
    // REQ-11731: la atracción enlaza a la guía de su ciudad, a las demás atracciones y al blog.
    const { pais, ciudad } = pagina.atraccion;
    const guiaRepo = guideFor(pais, ciudad);
    const guia = guiaRepo && guideIn(guiaRepo, lang) ? { href: `${pagina.city.href}#guia`, label: k.guide(lugar.city) } : null;
    const otras = atracciones(await getDestinations(), { pais, ciudad }).filter((a) => a.href !== pagina.href);
    const deCiudad = fromBlog({ pais, ciudad }, lang);
    const blog = deCiudad.cards.length ? deCiudad : fromBlog({ pais }, lang);
    // REQ-11799 UX-103: en una actividad los tours van primero y los enlaces a otras páginas después.
    const deActividad = !!pagina.atraccion.actividad;
    const enlaces = <AtraccionesNav lugares={otras} lang={lang} guias={guia ? [guia] : []} />;
    return (
        <DestinationsLayout eyebrow={`${lugar.city}, ${lugar.country}`} h1={p.h1} intro={p.intro} crumbs={p.crumbs} featured={null} jsonLd={p.jsonLd}>
            {!deActividad && enlaces}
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
            {deActividad && enlaces}
            <FromBlog cards={blog.cards} guides={blog.guides} lang={lang} />
        </DestinationsLayout>
    );
}
