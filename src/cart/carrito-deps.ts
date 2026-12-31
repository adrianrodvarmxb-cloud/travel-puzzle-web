/**
 * REQ-11163 · Dependencias reales del carrito en servidor (D1, ficha publicada, huella, azar y reloj), para la ruta
 * `/api/arma-tu-viaje/carrito` y para la página «Arma tu viaje» (lectura de «Tu viaje por día»). Solo arma; la lógica
 * vive en `src/cart/carrito.ts`.
 */
import type { CarritoDeps } from './carrito';
import type { CarritoMilaDeps } from './carrito-mila';

// REQ-11163
export async function carritoDeps(host: string | null = null): Promise<CarritoDeps> {
    const env = process.env as Record<string, string | undefined>;
    const { cartAddOn } = await import('@/cart/lib/flags');
    const enabled = cartAddOn(env, host); // REQ-11163: "preview" solo en versiones sin tráfico
    const { pageFlags } = await import('@/ficha/page');
    const { panelPlan } = await import('@/ficha/lib/panel-plan');
    const { repo, db } = await serverCartRepo();
    const flags = pageFlags(env, host);
    const planFlags = { bookings: flags.bookings, paidTours: flags.paidTours, directPurchase: flags.directPurchase };
    return {
        enabled,
        repo,
        ficha: async (source, slug, lang) => {
            if (source === 'tour') {
                const { loadTourFicha, tourFichaDeps } = await import('@/ficha/source-tour');
                const { load } = await loadTourFicha(await tourFichaDeps(), slug, lang, { freetour: false }); // decisión 42
                if (!load.ok) return null;
                const f = load.ficha;
                if (f.provider !== 'tangol') return { ficha: f, plan: panelPlan(f, planFlags) };
                const { loadTangolRates, tangolRatesDeps } = await import('@/booking/tangol-rates'); // REQ-12391: misma caché que su página de reserva
                return { ficha: f, plan: panelPlan(f, planFlags), tangol: await loadTangolRates(Number(f.externalRef), await tangolRatesDeps(env)) };
            }
            const { loadTripFicha, tripFichaDeps } = await import('@/ficha/source');
            const td = await tripFichaDeps();
            const { load } = await loadTripFicha(td, slug, lang);
            const s = load.ok ? await td.tripBySlug(slug) : null; // misma lectura (caché de la petición)
            if (!load.ok || !s) return null;
            const { localized } = await import('@/trips/lib/translation');
            const t = s.trip;
            const L = (k: string, es: string) => localized(s.translations ?? {}, lang, k, es);
            return {
                ficha: load.ficha, plan: panelPlan(load.ficha, planFlags),
                // REQ-11723: un viaje personalizado no tiene salidas ni opciones; sigue por cotizar.
                ...(t.kind === 'personalizado' ? {} : { viaje: {
                    options: t.options, availability: t.availability, minNoticeHours: t.minNoticeHours, extras: t.extras, priceNote: t.priceNote,
                    textos: { opciones: t.options.map((o) => L(`options.${o.id}.name`, o.name)), extras: t.extras.map((x, i) => ({ name: L(`extras.${i}.name`, x.name) })) },
                } }),
            };
        },
        // REQ-11738: con los tours de pago apagados no se consulta nada.
        evento: async (p) => {
            if (!flags.bookings || !flags.paidTours) return null;
            const [{ getPrisma }, { getTourSummary }, { createFreetourApi }, { resolveFreetourConfig }, { eventDetailPath }, { zFTEventDetail }, { findEventInfo }, { cacheKvText }, { kvTokenStore }] = await Promise.all([
                import('@/lib/prisma'), import('@/booking/tour-summary'), import('@/freetour/api'), import('@/freetour/lib/hosts'), import('@/freetour/lib/event-path'),
                import('@/lib/api/schemas/FTEvent.Schema'), import('@/booking/lib/event-info'), import('@/cache/kv-binding'), import('@/freetour/lib/token-store'),
            ]);
            const prisma = getPrisma();
            const t = await prisma.tour.findUnique({ where: { id: p.tour }, select: { externalId: true, providerId: true, isActive: true, country: { select: { iso2: true } } } });
            if (!t?.isActive || t.providerId !== 'freetour') return null;
            const cfg = resolveFreetourConfig(env);
            const kv = cacheKvText();
            const api = createFreetourApi({ config: cfg, fetch, tokenStore: kv ? kvTokenStore(kv) : undefined });
            const [s, eventos, detalle] = await Promise.all([
                getTourSummary(prisma, t.externalId, p.lang), api.get(`/tours/${t.externalId}/events`), api.get(eventDetailPath(cfg.apiVersion, p.evento)),
            ]).catch((e) => { console.error('[carrito] horario del operador:', (e as Error).message); return []; });
            const info = findEventInfo(eventos, p.evento); // el horario tiene que ser de ese tour
            const d = zFTEventDetail.safeParse((detalle as { data?: unknown } | undefined)?.data);
            return s && info && d.success
                ? { detalle: d.data, info, tour: { externalId: t.externalId, title: s.title, image: s.imageUrl ?? null, operator: s.provider ?? null, country: t.country?.iso2 ?? null, city: s.cityName ?? null } }
                : null;
        },
        proveedorDeAgencia: async (agencyId) => {
            const { results } = await db().prepare('SELECT "id" FROM "Proveedor" WHERE "agencyId" = ?1').bind(agencyId).all();
            return results.length === 1 ? String((results[0] as { id: unknown }).id) : null;
        },
        sha256,
        randomId: () => crypto.randomUUID(),
        randomSecret: () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
        now: () => new Date(),
    };
}

const sha256 = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** REQ-11163: repositorio del carrito sobre D1 (compartido por la ruta del carrito, la página y la lectura de Mila). */
async function serverCartRepo() {
    const { getD1 } = await import('@/lib/prisma');
    const { createServerCartRepo } = await import('@/cart/repository');
    type Stmt = { bind(...v: unknown[]): { all(): Promise<{ results: unknown[] }>; run(): Promise<unknown> } };
    const db = () => getD1() as unknown as { prepare(sql: string): Stmt };
    const repo = createServerCartRepo({
        all: async <T,>(sql: string, ...p: unknown[]) => (await db().prepare(sql).bind(...p).all()).results as T[],
        run: async (sql: string, ...p: unknown[]) => {
            const r = (await db().prepare(sql).bind(...p).run()) as { meta?: { changes?: number } };
            return Number(r?.meta?.changes ?? 0);
        },
    }, (m) => console.warn('[carrito]', m));
    return { repo, db };
}

/** REQ-11430: dependencias de la lectura del carrito para Mila y del código del botón «Revisar mi viaje con Mila». */
export async function carritoMilaDeps(enabled: boolean): Promise<CarritoMilaDeps> {
    const { repo } = await serverCartRepo();
    return { enabled, repo, sha256, fx: async () => (await import('@/trips/public-load')).loadFx() }; // REQ-11458
}

/** ¿Tiene algo en «Tu viaje»? Para volver ahí al terminar una reserva. Si falla, no. */
// REQ-12398
export async function tieneCarrito(host: string | null, cookie: string | null): Promise<boolean> {
    if (!cookie) return false;
    const { getCarrito } = await import('./carrito');
    const b = (await getCarrito(await carritoDeps(host), cookie).catch(() => null))?.body as { lines?: unknown[] } | null | undefined;
    return !!b?.lines?.length;
}
