/**
 * REQ-276: páginas institucionales y artículos publicados del blog. Sin ninguna, 404.
 * REQ-11272: con PRIMERA_PIEZA_ENABLED sale del mismo armado que el índice (home y /tours con el lastmod del catálogo,
 * hreflang y sin URLs repetidas con los demás sitemaps). Apagada, solo estas páginas (home y /tours sin fecha).
 */
import { urlsetXml } from '@/seo/lib/sitemaps';
import { sitePagesSitemapEntries } from '@/site/server';
import { TEXT_CACHE } from '@/perf/lib/headers';
import { sitemapResponse } from '@/destinations/sitemaps';
import { primeraPiezaOn } from '@/destinations/server';

export const dynamic = 'force-dynamic';

export async function GET() {
    if (primeraPiezaOn()) return sitemapResponse('sitemap-paginas.xml');
    const urls = sitePagesSitemapEntries({ catalogLastmod: null });
    if (!urls.length) return new Response('Not found', { status: 404 });
    return new Response(urlsetXml(urls), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': TEXT_CACHE /* REQ-11042 */ } });
}
