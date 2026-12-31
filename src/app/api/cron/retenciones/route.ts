import { NextResponse } from 'next/server';
import { runHoldSweep } from '@/payments/hold-sweep';
import { sweepDeps } from '@/payments/deps';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { barrerSolicitudes } from '@/reservas-proveedor/barrido';
import { barridoDeps, pagoApiDeps, recordatoriosViajeDeps } from '@/reservas-proveedor/deps';
import { recordarPagosApi } from '@/reservas-proveedor/pago-api'; // REQ-11923
import { recordarViajes } from '@/reservas-proveedor/recordatorios-viaje';
import { revisarColgadas } from '@/tangol/colgadas';
import { barrerCarrito } from '@/cart/viaje-deps';
import { colgadasDepsFromEnv } from '@/tangol/colgadas-deps';
import { getD1 } from '@/lib/prisma';
import { purgeSearchLog, type LogDb } from '@/search/log';

export const dynamic = 'force-dynamic';

/** REQ-3484: aviso del día 5 y liberación de retenciones vencidas. La llama el cron del Worker cada hora. Apagada (STRIPE_HOLD_ENABLED) responde «skipped». */
export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) // REQ-11024
    {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // REQ-11345: antes del barrido, las reservas de Tangol colgadas en RESERVING se consultan (solo lectura) y quedan con su
    // estado real; así el barrido no libera una que Tangol sí confirmó (REQ-11344). No cobra ni libera. Un fallo no tumba el barrido.
    const colgadas = await colgadasDepsFromEnv(process.env as Record<string, string | undefined>).then(revisarColgadas)
        .catch((e) => { console.error('[tangol-colgadas]', (e as Error).message); return { error: 'colgadas' as const }; });
    console.log('[tangol-colgadas]', JSON.stringify(colgadas));
    const summary = await runHoldSweep(sweepDeps());
    console.log('[retenciones]', JSON.stringify(summary));
    // REQ-11265, REQ-11267: recordatorios y vencimiento de las solicitudes de reserva al proveedor. Un fallo aquí (p. ej.
    // la migración 0041 sin aplicar) no tumba el barrido de retenciones. No cobra ni libera (PR 4).
    const reservas = await barrerSolicitudes(barridoDeps(process.env as Record<string, string | undefined>))
        .catch((e) => { console.error('[reserva-proveedor] barrido:', (e as Error).message); return { error: 'barrido' as const }; });
    console.log('[reserva-proveedor]', JSON.stringify(reservas));
    // REQ-11385: recordatorios antes del viaje (30, 7 y 2 días) de las reservas bajo solicitud confirmadas y pagadas.
    const viajes = await recordarViajes(recordatoriosViajeDeps(process.env as Record<string, string | undefined>))
        .catch((e) => { console.error('[reserva-proveedor] recordatorios de viaje:', (e as Error).message); return { error: 'recordatorios' as const }; });
    console.log('[reserva-proveedor] viajes', JSON.stringify(viajes));
    // REQ-11923: pago a Extime y Big Bus (apagado sin PAGO_EXTIME_MODO / PAGO_BIGBUS_MODO).
    const pagos = await recordarPagosApi(pagoApiDeps(process.env as Record<string, string | undefined>))
        .catch((e) => { console.error('[pago-api]', (e as Error).message); return { error: 'pago-api' as const }; });
    console.log('[pago-api]', JSON.stringify(pagos));
    // REQ-11701 (dictamen 21-12-2026): viajes del carrito: cargos sin respuesta, enlaces vencidos y tarjetas por borrar. Corre aun con
    // CART_CHECKOUT_ON apagada: borrar una tarjeta no depende de la bandera. Sin viajes autorizados son 3 lecturas de tablas vacías.
    const carrito = await barrerCarrito(process.env as Record<string, string | undefined>)
        .catch((e) => { console.error('[carrito] barrido:', (e as Error).message); return { error: 'carrito' as const }; });
    console.log('[carrito]', JSON.stringify(carrito));
    // REQ-1311, REQ-12238: borrado de búsquedas viejas (400 días) y, a las 3 a. m., de las poco repetidas de más de 30. Corre aun con el registro apagado.
    await purgeSearchLog(() => getD1() as unknown as LogDb, Date.now());
    return NextResponse.json({ success: true, ...summary, reservas, viajes, colgadas, carrito });
}
