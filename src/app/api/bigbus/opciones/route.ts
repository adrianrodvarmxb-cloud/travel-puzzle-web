import { NextResponse } from 'next/server';
import { BIGBUS_CITY_KEYWORDS, BIGBUS_CITY_REFS, octoApiFromEnv, planStoreFromEnv } from '@/octo/deps';
import { buildCatalogPlan } from '@/octo/lib/catalog';
import { cached, cacheKey, POLICY } from '@/cache/edge';
import { publicCalendar, publicCity } from '@/octo/lib/public-view';

export const dynamic = 'force-dynamic';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// REQ-12267: fechas reales, desde ayer y a lo más 62 días (la caja pide 60).
const rangoValido = (from: string, to: string) => {
    const a = Date.parse(`${from}T00:00:00Z`), b = Date.parse(`${to}T00:00:00Z`);
    return a >= Date.now() - 2 * 864e5 && b >= a && b - a <= 62 * 864e5;
};

/**
 * REQ-3423: opciones y calendario de compra directa de Big Bus para la ficha (?ref=NYC; con productId, optionId,
 * from y to trae el calendario en vivo). Sin BIGBUS_OCTO_ENABLED responde 404. Nunca devuelve el net.
 */
export async function GET(request: Request) {
    const api = octoApiFromEnv(request.headers.get('host'));
    if (!api) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const q = new URL(request.url).searchParams;
    let plan = await planStoreFromEnv().load().catch(() => null);
    // REQ-3329: en «preview» el cron no corre y no hay plan guardado; se arma al vuelo con la API de prueba, sin escribir.
    if (!plan && process.env.BIGBUS_OCTO_ENABLED === 'preview') {
        plan = await api.getProducts().then((r) => buildCatalogPlan(r.items, BIGBUS_CITY_REFS, BIGBUS_CITY_KEYWORDS, new Date())).catch(() => null);
    }
    const city = publicCity(plan, q.get('ref') ?? '');
    if (!city) return NextResponse.json({ city: null }, { status: 404 });
    const productId = q.get('productId');
    const optionId = q.get('optionId');
    const from = q.get('from') ?? '';
    const to = q.get('to') ?? '';
    if (!productId || !optionId || !DATE.test(from) || !DATE.test(to) || !rangoValido(from, to)) return NextResponse.json({ city });
    const product = city.products.find((p) => p.productId === productId);
    const option = product?.options.find((o) => o.optionId === optionId);
    if (!option) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    try {
        // REQ-3436: precios en la moneda del producto en el plan (USD si Big Bus la ofrece).
        const currency = product?.currency ?? undefined;
        // REQ-11531: un minuto compartido por producto, opción y rango; un error no se guarda.
        const calendar = await cached(cacheKey('disponibilidad-bigbus', { productId, optionId, from, to, currency }), POLICY.disponibilidad,
            async () => publicCalendar((await api.availabilityCalendar({ productId, optionId, localDateStart: from, localDateEnd: to, currency })).items));
        return NextResponse.json({ city, calendar });
    } catch (e) {
        console.error('[bigbus-octo] calendario:', (e as Error).message);
        return NextResponse.json({ city, calendar: [] }, { status: 502 });
    }
}
