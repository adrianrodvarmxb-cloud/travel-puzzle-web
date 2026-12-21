/**
 * REQ-11701 · Dependencias reales de `autorizarViaje` (D1, ficha publicada, tipo de cambio, Stripe y candado de
 * publicación). Solo arma; la lógica vive en `src/cart/autorizar.ts`.
 */
import type { AutorizarDeps } from './autorizar';
import type { ServerCartLine } from './lib/server-store';

type Stmt = { bind(...v: unknown[]): { all(): Promise<{ results: unknown[] }>; run(): Promise<unknown> } };

// REQ-11701
export async function autorizarDeps(host: string | null): Promise<AutorizarDeps> {
    const env = process.env as Record<string, string | undefined>;
    const { cartFlags } = await import('@/cart/lib/flags');
    const { carritoDeps } = await import('@/cart/carrito-deps');
    const { parseCartCookie } = await import('@/cart/lib/priced-piece');
    const { tourPermite, permite } = await import('@/proveedores/lib/publicacion');
    const { loadFx } = await import('@/trips/public-load');
    const { finalMXN } = await import('@/trips/lib/money');
    const { cancellationSummary } = await import('@/ficha/lib/cancellation');
    const { createStripeClient } = await import('@/payments/stripe-client');
    const { getD1 } = await import('@/lib/prisma');
    const { providerSql } = await import('@/catalog/lib/provider-visibility'); // REQ-3312: solo tours de proveedores visibles
    const db = () => getD1() as unknown as { prepare(sql: string): Stmt };
    const cd = await carritoDeps(host);
    const fx = await loadFx().catch(() => null);
    const nombres = new Map(((await db().prepare('SELECT "id", "nombre" FROM "Proveedor"').bind().all().catch(() => ({ results: [] }))).results as { id: string; nombre: string }[]).map((r) => [r.id, r.nombre]));
    const stripe = createStripeClient({ secretKey: env.STRIPE_SECRET_KEY ?? '', fetch, apiBase: env.STRIPE_API_BASE });

    /** La ficha de una línea: código de viaje o `<proveedor>-<id>` de un tour. */
    async function slugDe(ref: string): Promise<{ source: 'viaje' | 'tour'; slug: string } | null> {
        const t = (await db().prepare('SELECT "slug" FROM "Trip" WHERE lower("code") = ?1 LIMIT 1').bind(ref).all()).results[0] as { slug?: string } | undefined;
        if (t?.slug) return { source: 'viaje', slug: t.slug };
        const m = /^(.+)-(\d+)$/.exec(ref);
        if (!m) return null;
        const r = (await db().prepare(`SELECT "slug" FROM "Tour" WHERE lower("providerId") = ?1 AND "externalId" = ?2${providerSql(env)} LIMIT 1`).bind(m[1], Number(m[2])).all()).results[0] as { slug?: string } | undefined;
        return r?.slug ? { source: 'tour', slug: r.slug } : null;
    }

    return {
        enabled: cartFlags(env).checkout,
        carrito: async (cookie) => {
            const c = parseCartCookie(cookie);
            if (!c) return null;
            const cart = await cd.repo.load(c.id, await cd.sha256(c.secret));
            return cart ? { id: cart.id, lines: cart.lines } : null;
        },
        puedeCobrar: (p) => tourPermite(p, 'cobrar') || permite(p, 'cobrar'), // tour por API o viaje de carga manual
        nombreProveedor: (p) => nombres.get(p) ?? p,
        aMxn: (amount, currency) => {
            const c = currency.toUpperCase();
            return c === 'MXN' || c === 'USD' || c === 'EUR' ? (finalMXN(amount, c, fx) ?? NaN) : NaN; // sin tipo de cambio no se autoriza
        },
        politica: async (l: ServerCartLine) => {
            const s = await slugDe(l.ref).catch(() => null);
            const f = s ? await cd.ficha(s.source, s.slug, 'es').catch(() => null) : null;
            const c = f?.ficha.cancellation;
            return c?.text?.trim() || cancellationSummary(c?.hours, 'es');
        },
        crearCliente: (email) => stripe.createCustomer(email, { uso: 'mismo_viaje' }),
        crearSesion: (params) => stripe.createCheckoutSession(params),
        guardar: async (a) => {
            await db().prepare(
                'INSERT INTO "CarritoAutorizacion" ("folio","cartId","email","userId","stripeCustomerId","setupSessionId","textoVersion","idioma","lineas","totalMxn") VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)',
            ).bind(a.folio, a.cartId, a.email, a.userId, a.stripeCustomerId, a.setupSessionId, a.textoVersion, a.idioma, JSON.stringify({ lineas: a.autorizacion.lineas, servicios: a.servicios, personas: a.personas }), a.autorizacion.totalMxn).run();
        },
        folio: () => `TPV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        baseUrl: env.NEXT_PUBLIC_SITE_URL ?? 'https://travelpuzzle.com.mx',
    };
}
