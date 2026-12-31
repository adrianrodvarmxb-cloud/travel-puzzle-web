import { NextResponse } from 'next/server';
import { catalogSyncDeps } from '@/octo/sync-deps';
import { runBigBusCatalogSync } from '@/octo/catalog-sync';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { bigbusOkKey, planBigBus } from '@/octo/lib/sync-window';
import { cacheKvText } from '@/cache/kv-binding';
import { avisarPO, canalesAvisoPODesdeEntorno } from '@/notifications/aviso-po';
import { sendEmail } from '@/notifications/resend';

export const dynamic = 'force-dynamic';

/**
 * REQ-3416: catálogo diario de Big Bus por OCTO (lo llama el cron del Worker). Con la bandera apagada no hace nada.
 * REQ-11051: el Worker la llama de 12:20 a 12:50 UTC cada 10 min; corre hasta que salga bien (marca en KV) y, si el
 * último intento falla, avisa al PO.
 */
export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) // REQ-11024
    {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const now = new Date();
    const kv = cacheKvText();
    const okHoy = kv ? (await kv.get(bigbusOkKey(now)).catch(() => null)) !== null : false;
    const plan = planBigBus({ now, okHoy });
    if (!plan.correr) return NextResponse.json({ status: 'skipped', reason: 'ya salió bien hoy' });
    const result = await runBigBusCatalogSync(catalogSyncDeps(now));
    // REQ-12266: «se conservó el anterior» no cuenta como éxito: se reintenta y, al último, se avisa.
    const fallo = result.status === 'error' ? result.message : result.status === 'kept' ? result.reason : null;
    if (fallo === null) {
        await kv?.put(bigbusOkKey(now), result.status, { expirationTtl: 2 * 24 * 3600 }).catch(() => undefined);
    } else if (plan.ultimo) {
        await avisarPO(
            { asunto: 'Falló el catálogo diario de Big Bus', texto: `Los 4 intentos de hoy (12:20 a 12:50 UTC) fallaron: ${fallo}. El sitio sigue con el catálogo anterior.` },
            canalesAvisoPODesdeEntorno(process.env, { fetch, sendEmail, log: console.log }),
        ).catch((e) => console.error('[bigbus-sync] no se pudo avisar al PO:', (e as Error).message));
    }
    return NextResponse.json(result, { status: result.status === 'error' ? 502 : 200 });
}
