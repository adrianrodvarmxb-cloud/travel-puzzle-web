/**
 * REQ-102: respuesta de los sitemaps (route handlers). Tras PRIMERA_PIEZA_ENABLED: apagada = 404, como hoy.
 * Se calculan del árbol de destinos (caché de 5 min), así que se rehacen solos después de cada sync.
 */
import { TEXT_CACHE } from '@/perf/lib/headers';
import { buildSitemaps, catalogLastmod } from '@/seo/lib/sitemaps';
import { sitemapInput } from './lib/page-model';
import { getDestinations, getPublishedTripRows, primeraPiezaOn, siteUrl } from './server';
import { allTours } from './lib/catalog';
import { viajesSitemapTrips } from '@/seo/lib/sitemaps-viajes';
import { isKindVisible, visibilityFromEnv } from '@/trips/lib/visibility';
import { sitePagesSitemapEntries } from '@/site/server';
import { localeUrlsEnabled } from '@/i18n/lib/flags';

const XML = { 'content-type': 'application/xml; charset=utf-8', 'cache-control': TEXT_CACHE }; // REQ-11042
const notFound = () => new Response('Not found', { status: 404 });

// REQ-102 REQ-584
export async function sitemapResponse(file: string): Promise<Response> {
    if (!primeraPiezaOn()) return notFound();
    const [tree, tripRows] = await Promise.all([getDestinations(), getPublishedTripRows()]);
    const { index, files } = built(tree, tripRows);
    const body = file === 'sitemap-index.xml' ? index : files[file];
    return body ? new Response(body, { headers: XML }) : notFound();
}

// REQ-12264: el XML de todo el catálogo se arma una vez por copia de datos, no en cada petición (ni por nombre inventado).
let last: { tree: unknown; tripRows: unknown; env: string; out: ReturnType<typeof buildSitemaps> } | null = null;
function built(tree: Awaited<ReturnType<typeof getDestinations>>, tripRows: Awaited<ReturnType<typeof getPublishedTripRows>>) {
    const env = JSON.stringify([siteUrl(), visibilityFromEnv(process.env as Record<string, string | undefined>), localeUrlsEnabled(process.env as Record<string, string | undefined>)]);
    if (last && last.tree === tree && last.tripRows === tripRows && last.env === env) return last.out;
    // REQ-584: viajes con ficha canónica en /viajes (los que no viven bajo /destinos), con su interruptor.
    const placed = new Set(tree.flatMap((c) => c.cities.flatMap((ci) => allTours(ci).filter((t) => t.kind === 'own').map((t) => t.id))));
    const vis = visibilityFromEnv(process.env as Record<string, string | undefined>);
    // REQ-663 (Gate 3): con LOCALE_URLS_ENABLED, alternates por idioma; apagada, el XML de siempre.
    const locales = localeUrlsEnabled(process.env as Record<string, string | undefined>);
    const trips = viajesSitemapTrips(tripRows, placed, (k) => isKindVisible(k, vis), locales);
    const input = sitemapInput(tree, siteUrl(), { locales });
    // REQ-276 REQ-1341 REQ-11272: sitemap-paginas.xml (con la home y /tours) se arma junto con los demás, sin repetir
    // URLs, y el índice lo lista con el lastmod real de sus URLs.
    const pages = sitePagesSitemapEntries({ catalogLastmod: catalogLastmod(input) });
    const out = buildSitemaps({ ...input, trips, pages });
    last = { tree, tripRows, env, out };
    return out;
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
