import { NextResponse } from 'next/server';
import { deleteCarritoLine, getCarrito, postCarrito, type CarritoDeps, type CarritoResponse } from '@/cart/carrito';
import { CART_COOKIE, readCookie } from '@/cart/lib/priced-piece';

export const dynamic = 'force-dynamic';

/**
 * REQ-11163 (ola 10, PR 3 de 4): carrito en servidor de «Arma tu viaje». GET lee, POST agrega desde la ficha y DELETE
 * quita una línea. Solo arma dependencias; la lógica vive en `src/cart/carrito.ts`. Con CART_ADD_ENABLED apagada: 404.
 * Nunca se guarda en caché del borde (respuesta por dueño, `private, no-store`).
 */
async function deps(): Promise<CarritoDeps> {
    const env = process.env as Record<string, string | undefined>;
    const enabled = env.CART_ADD_ENABLED === 'true';
    const { getD1 } = await import('@/lib/prisma');
    const { createServerCartRepo } = await import('@/cart/repository');
    const { pageFlags } = await import('@/ficha/page');
    const { panelPlan } = await import('@/ficha/lib/panel-plan');
    type Stmt = { bind(...v: unknown[]): { all(): Promise<{ results: unknown[] }>; run(): Promise<unknown> } };
    const db = () => getD1() as unknown as { prepare(sql: string): Stmt };
    const repo = createServerCartRepo({
        all: async <T,>(sql: string, ...p: unknown[]) => (await db().prepare(sql).bind(...p).all()).results as T[],
        run: async (sql: string, ...p: unknown[]) => {
            const r = (await db().prepare(sql).bind(...p).run()) as { meta?: { changes?: number } };
            return Number(r?.meta?.changes ?? 0);
        },
    }, (m) => console.warn('[carrito]', m));
    const flags = pageFlags(env);
    const planFlags = { bookings: flags.bookings, paidTours: flags.paidTours, directPurchase: flags.directPurchase };
    return {
        enabled,
        repo,
        ficha: async (source, slug, lang) => {
            if (source === 'tour') {
                const { loadTourFicha, tourFichaDeps } = await import('@/ficha/source-tour');
                const { load } = await loadTourFicha(await tourFichaDeps(), slug, lang, { freetour: false }); // decisión 42
                return load.ok ? { ficha: load.ficha, plan: panelPlan(load.ficha, planFlags) } : null;
            }
            const { loadTripFicha, tripFichaDeps } = await import('@/ficha/source');
            const { load } = await loadTripFicha(await tripFichaDeps(), slug, lang);
            return load.ok ? { ficha: load.ficha, plan: panelPlan(load.ficha, planFlags) } : null;
        },
        proveedorDeAgencia: async (agencyId) => {
            const { results } = await db().prepare('SELECT "id" FROM "Proveedor" WHERE "agencyId" = ?1').bind(agencyId).all();
            return results.length === 1 ? String((results[0] as { id: unknown }).id) : null;
        },
        sha256: async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join(''),
        randomId: () => crypto.randomUUID(),
        randomSecret: () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
        now: () => new Date(),
    };
}

function reply(r: CarritoResponse): NextResponse {
    const res = r.status === 404 && r.body === null ? new NextResponse(null, { status: 404 }) : NextResponse.json(r.body, { status: r.status });
    res.headers.set('Cache-Control', 'private, no-store');
    if (r.setCookie) res.headers.append('Set-Cookie', r.setCookie);
    return res;
}

const cookieOf = (req: Request) => readCookie(req.headers.get('cookie'), CART_COOKIE);

export async function GET(req: Request) {
    return reply(await getCarrito(await deps(), cookieOf(req)));
}

export async function POST(req: Request) {
    const body = await req.json().catch(() => null);
    return reply(await postCarrito(await deps(), cookieOf(req), body));
}

export async function DELETE(req: Request) {
    const body = await req.json().catch(() => null);
    return reply(await deleteCarritoLine(await deps(), cookieOf(req), body));
}
