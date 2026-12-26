import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DestinationsLayout } from '@/components/destinations/DestinationsLayout';
import { GuiasList } from '@/components/destinations/GuiasList';
import { toMetadata } from '@/destinations/metadata';
import { crumbsBreadcrumb, guidesItemList } from '@/seo/lib/listing-ld';
import { destinosLanguage, getDestinations, primeraPiezaOn, siteUrl } from '@/destinations/server';
import { isOrdenNoFreetourPrimero } from '@/tours/lib/orden-origen'; // REQ-11116
import { guidesIndexFor, loadGuides } from '@/destinations/guias';
import { GUIDES_PATH, citiesWithOtherProviders, guidesIndexNonFreetourFirst, guidesLangs, guidesPageCopy, guidesPageMeta } from '@/destinations/lib/guias-index';
import type { GuideLang } from '@/destinations/lib/guia';

export const dynamic = 'force-dynamic';

/** REQ-3334: idioma de la página solo si hay guías en él (es o en); otro idioma, null (404). */
async function pageLang(): Promise<{ lang: GuideLang; hreflang: boolean } | null> {
    const { lang, hreflang } = await destinosLanguage();
    const langs = guidesLangs(loadGuides());
    return (langs as string[]).includes(lang) ? { lang: lang as GuideLang, hreflang } : null;
}

export async function generateMetadata(): Promise<Metadata> {
    if (!primeraPiezaOn()) return {};
    const l = await pageLang();
    if (!l) return {};
    return toMetadata(guidesPageMeta({ lang: l.lang, siteUrl: siteUrl(), langs: guidesLangs(loadGuides()) }), null, { hreflang: l.hreflang });
}

/** REQ-3334: índice de las guías de ciudad por país (gate A3), en español y en inglés (gate B2). */
export default async function GuiasPage() {
    if (!primeraPiezaOn()) notFound();
    const l = await pageLang();
    if (!l) notFound();
    const base = guidesIndexFor(l.lang);
    // REQ-11116 (Regla A): con ORDEN_NO_FREETOUR_PRIMERO, primero las ciudades con algún proveedor no FREETOUR. Si el árbol
    // de destinos falla, el índice queda como hoy (la página no depende de él).
    const index = isOrdenNoFreetourPrimero(process.env as Record<string, string | undefined>)
        ? await getDestinations().then((tree) => guidesIndexNonFreetourFirst(base, citiesWithOtherProviders(tree)), () => base)
        : base;
    if (!index.length) notFound();
    const c = guidesPageCopy(l.lang);
    const crumbs = [{ name: c.home, href: '/' }, { name: c.h1, href: GUIDES_PATH }];
    return (
        <DestinationsLayout eyebrow="Travel Puzzle" h1={c.h1} intro={c.lead} crumbs={crumbs} featured={null} jsonLd={[crumbsBreadcrumb(siteUrl(), crumbs, l.lang) /* REQ-11274: el mismo arreglo de las migas visibles */, guidesItemList(siteUrl(), c.h1, index)].filter((x) => x !== null) /* REQ-11031 */}>
            <GuiasList index={index} counts={Object.fromEntries(index.map((x) => [x.pais, c.count(x.count)]))} label={c.search} none={c.none} />
        </DestinationsLayout>
    );
}
