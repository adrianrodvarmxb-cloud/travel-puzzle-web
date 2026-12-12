import { NextResponse } from 'next/server';
import { runHoldSweep } from '@/payments/hold-sweep';
import { sweepDeps } from '@/payments/deps';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { barrerSolicitudes } from '@/reservas-proveedor/barrido';
import { barridoDeps, recordatoriosViajeDeps } from '@/reservas-proveedor/deps';
import { recordarViajes } from '@/reservas-proveedor/recordatorios-viaje';

export const dynamic = 'force-dynamic';

/** REQ-3484: aviso del día 5 y liberación de retenciones vencidas. La llama el cron del Worker cada hora. Apagada (STRIPE_HOLD_ENABLED) responde «skipped». */
export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) // REQ-11024
    {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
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
    return NextResponse.json({ success: true, ...summary, reservas, viajes });
}
