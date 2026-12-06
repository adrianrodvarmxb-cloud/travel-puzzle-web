/**
 * REQ-102: respuesta de los sitemaps (route handlers). Tras PRIMERA_PIEZA_ENABLED: apagada = 404, como hoy.
 * Se calculan del árbol de destinos (caché de 5 min), así que se rehacen solos después de cada sync.
 */
import { TEXT_FILE_CACHE } from '@/seo/lib/text-cache';
import { buildSitemaps, pagesIndexLastmod } from '@/seo/lib/sitemaps';
import { sitemapInput } from './lib/page-model';
import { getDestinations, getPublishedTripRows, primeraPiezaOn, siteUrl } from './server';
import { allTours } from './lib/catalog';
import { viajesSitemapTrips } from '@/seo/lib/sitemaps-viajes';
import { isKindVisible, visibilityFromEnv } from '@/trips/lib/visibility';
import { sitePagesSitemap } from '@/site/server';
import { localeUrlsEnabled } from '@/i18n/lib/flags';

const XML = { 'content-type': 'application/xml; charset=utf-8', 'cache-control': TEXT_FILE_CACHE }; // REQ-11042
const notFound = () => new Response('Not found', { status: 404 });

// REQ-102 REQ-584
export async function sitemapResponse(file: string): Promise<Response> {
    if (!primeraPiezaOn()) return notFound();
    // REQ-276: si hay páginas institucionales o blog encendidos, el índice suma sitemap-paginas.xml.
    // REQ-1341: con el lastmod real de sus URLs (antes iba sin fecha aunque el blog cambiara cada día).
    const pages = sitePagesSitemap();
    const extra = pages.length ? [{ loc: `${siteUrl().replace(/\/+$/, '')}/sitemap-paginas.xml`, lastmod: pagesIndexLastmod(pages) }] : [];
    const [tree, tripRows] = await Promise.all([getDestinations(), getPublishedTripRows()]);
    // REQ-584: viajes con ficha canónica en /viajes (los que no viven bajo /destinos), con su interruptor.
    const placed = new Set(tree.flatMap((c) => c.cities.flatMap((ci) => allTours(ci).filter((t) => t.kind === 'own').map((t) => t.id))));
    const vis = visibilityFromEnv(process.env as Record<string, string | undefined>);
    const trips = viajesSitemapTrips(tripRows, placed, (k) => isKindVisible(k, vis));
    // REQ-663 (Gate 3): con LOCALE_URLS_ENABLED, alternates por idioma; apagada, el XML de siempre.
    const locales = localeUrlsEnabled(process.env as Record<string, string | undefined>);
    const { index, files } = buildSitemaps({ ...sitemapInput(tree, siteUrl(), { locales }), trips }, extra);
    const body = file === 'sitemap-index.xml' ? index : files[file];
    return body ? new Response(body, { headers: XML }) : notFound();
}

/** REQ-586: los archivos de sitemap que lista el índice, ya armados (para IndexNow). Apagada PRIMERA_PIEZA: ninguno. */
export async function sitemapFiles(): Promise<Record<string, string>> {
    const index = await sitemapResponse('sitemap-index.xml');
    if (!index.ok) return {};
    const names = [...(await index.text()).matchAll(/<loc>[^<]*\/([^/<]+\.xml)<\/loc>/g)].map((m) => m[1]);
    const out: Record<string, string> = {};
    for (const name of names) {
        const r = await sitemapResponse(name).catch(() => null);
        if (r?.ok) out[name] = await r.text();
    }
    return out;
}
