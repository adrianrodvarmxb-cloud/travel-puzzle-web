// REQ-11081: manejador de POST /api/ops/prueba-cobro (puerta + despacho). La ruta solo le pasa la petición y el cargador
// de dependencias reales; así se prueba con dependencias falsas. npx vitest run src/payments/prueba-cobro-route.test.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { autorizado } from '@/agente/lib/catalogo';
import { pruebaCobroHabilitada, reembolsoVivoPermitido } from './lib/prueba-cobro';
import { isStripeEnabled } from './lib/checkout';
import { crearPrueba, estadoPrueba, reembolsarPrueba, type PruebaCobroDeps } from './prueba-cobro';

const body = z.discriminatedUnion('action', [
    z.object({ action: z.literal('crear'), code: z.string().trim().min(3).max(40).optional() }),
    z.object({ action: z.literal('estado'), paymentId: z.string().min(4).max(60) }),
    z.object({ action: z.literal('reembolsar'), paymentId: z.string().min(4).max(60) }),
]);

const sinCache = { headers: { 'cache-control': 'no-store' } };
const STATUS: Record<string, number> = {
    trip_not_found: 404, request_not_found: 404, payment_not_found: 404, not_found: 404, disabled: 404,
    not_test_request: 403, live: 409, not_paid: 409, no_intent: 409, submit_failed: 409, invalid_amount: 400, no_fx: 503, stripe_error: 502,
};

/** Puerta: bandera + Stripe encendido + Bearer en tiempo constante. Apagada o sin llave cargada: 404, como si no existiera. */
export function puertaPruebaCobro(authorization: string | null, env: Record<string, string | undefined>): NextResponse | null {
    if (!pruebaCobroHabilitada(env) || !isStripeEnabled(env.STRIPE_ENABLED)) return NextResponse.json({ error: 'not_found' }, { status: 404, ...sinCache });
    if (!autorizado(authorization, env.PRUEBA_COBRO_TOKEN)) return NextResponse.json({ error: 'unauthorized' }, { status: 401, ...sinCache });
    return null;
}

export async function pruebaCobro(req: Request, cargar: () => Promise<PruebaCobroDeps>, env: Record<string, string | undefined> = process.env as Record<string, string | undefined>): Promise<NextResponse> {
    const no = puertaPruebaCobro(req.headers.get('authorization'), env); if (no) return no;
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'invalid' }, { status: 400, ...sinCache });
    const d = await cargar();
    const r = parsed.data.action === 'crear' ? await crearPrueba({ code: parsed.data.code }, d)
        : parsed.data.action === 'estado' ? await estadoPrueba(parsed.data.paymentId, d)
        : await reembolsarPrueba(parsed.data.paymentId, d, { vivo: reembolsoVivoPermitido(env) }); // REQ-11120
    if (r.ok) return NextResponse.json(r, sinCache);
    return NextResponse.json(r, { status: STATUS[r.code] ?? 400, ...sinCache });
}
