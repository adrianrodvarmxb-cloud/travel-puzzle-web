/**
 * REQ-10963 (decisión A del PO, 29-11-2026): catálogo de ciudades con página para el agente de guías (solo lectura,
 * público): `/destinos/<pais>/<ciudad>` con ≥1 tour activo, estén o no en el sitemap, con sus tours activos y si
 * hoy están indexadas. Sale del mismo árbol de destinos que pinta las páginas (caché de 5 min), así que no inventa
 * páginas: lo que lista responde 200. No expone nada que la página no muestre.
 */
import { NextResponse } from 'next/server';
import { getDestinations } from '@/destinations/server';
import { cityPagesFromTree } from '@/destinations/lib/guias-catalog';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const pages = cityPagesFromTree(await getDestinations());
        return NextResponse.json(pages, { headers: { 'Cache-Control': pages.length ? 'public, max-age=3600, s-maxage=3600' : 'no-store' } });
    } catch (e) {
        console.error('[guias] catálogo de ciudades:', (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}
