import { NextResponse } from 'next/server';
import { getPrisma, getD1 } from '@/lib/prisma';
import { fallasSecundarias } from '@/catalog/lib/cron-resultado';
import { createFreetourApi } from '@/freetour/api';
import { resolveFreetourConfig } from '@/freetour/lib/hosts';
import { runSyncStep } from '@/catalog/sync';
import { createCatalogRepo } from '@/catalog/repository';
import { runGuardedSyncStep } from '@/catalog/guarded-sync';
import { createGuardedRepo, createCityIndexRepo } from '@/catalog/guarded-repository';
import { isSyncGuardEnabled } from '@/catalog/lib/guard-plan';
import { refreshStaleReviews, withHourlyStaleList } from '@/reviews/service'; // REQ-11454
import { cached } from '@/cache/edge'; // REQ-11454
import { createReviewRepo } from '@/reviews/repository';
import { runDeparturesStep } from '@/departures/sync';
import { createDeparturesRepo } from '@/departures/repository';
import { freetourSource } from '@/departures/sources/freetour';
import { repairSearchIndex, searchRebuilder } from '@/search/rebuild';
import { runTaxonomyStep } from '@/taxonomy/recompute';
import { createTaxonomyRepo } from '@/taxonomy/repository';
import { taxonomySyncEnabled } from '@/taxonomy/lib/run-plan';
import { AGENCY_MAPPINGS, DEFAULT_DICTIONARY, DEFAULT_MAPPINGS } from '@/taxonomy/data';
import { taxonomyLineageEnabled } from '@/taxonomy/lib/lineage';
import { createLineageRepo } from '@/taxonomy/lineage-repository';
import { runStorePassStep } from '@/taxonomy/store-pass';
import { createStoreRepo } from '@/taxonomy/store-repository';
import { taxonomyStoreMode } from '@/taxonomy/lib/stored';
import { rawArchiveFromEnv } from '@/ingest/deps';
import countries from '../../../../../data/countries.json';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { cacheKvText } from '@/cache/kv-binding';
import { kvTokenStore } from '@/freetour/lib/token-store';
import { avisarPO, canalesAvisoPODesdeEntorno } from '@/notifications/aviso-po';
import { sendEmail } from '@/notifications/resend';
import { avisarSinSync } from '@/catalog/sync-alert';

export const dynamic = 'force-dynamic';

/**
 * Un paso de la sincronización diaria del catálogo (una página por llamada).
 * La llama el cron del Worker (worker.ts) con CRON_SECRET.
 * Antes escribía data/tours.json, que en Cloudflare no persiste; ahora guarda en D1.
 * Cuando el catálogo del día ya terminó, usa los minutos libres para traer las
 * reseñas reales de los tours más reseñados (5 por llamada).
 */
const REVIEWS_PER_TICK = 5;
/** REQ-049: tours por minuto para leer salidas (~8,000 tours en un día, cada uno como máximo 1 vez cada 20 h). */
const DEPARTURES_PER_TICK = 8;
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (!cronAutorizado(authHeader, process.env.CRON_SECRET)) // REQ-11024
  {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // REQ-11047: el token se comparte entre ticks del cron por KV (≤ 30 /login al día en lugar de uno por tick).
    const kvText = cacheKvText();
    const api = createFreetourApi({ config: resolveFreetourConfig(process.env), fetch, tokenStore: kvText ? kvTokenStore(kvText) : undefined });
    const prisma = getPrisma({ todosLosProveedores: true }); // REQ-3311: el sync ve todos los proveedores
    const now = new Date();
    // REQ-071…078: sync blindado (staging, barrera de cordura, hash, presencia, log). Apagado = sync de hoy, idéntico.
    if (isSyncGuardEnabled(process.env.SYNC_GUARD_ENABLED)) {
      const guardedRepo = createGuardedRepo(prisma, getD1() as never);
      const guarded = await runGuardedSyncStep({
        api,
        repo: guardedRepo,
        countries: countries as never,
        now,
        // REQ-11050: el PO se entera de cada corrida abortada (correo y WhatsApp de Mila).
        notify: (asunto, texto) => avisarPO({ asunto, texto }, canalesAvisoPODesdeEntorno(process.env, { fetch, sendEmail, log: console.log })),
        // REQ-090: al cerrar cada corrida exitosa guarda el estado de indexación de las ciudades (14 días reales).
        indexing: createCityIndexRepo(getD1() as never),
        rebuildSearch: searchRebuilder(process.env, getD1), // REQ-048/365
        // REQ-743: copia exacta de cada item de /tours en R2 privado, tras RAW_ARCHIVE_ENABLED (apagada). Si falla, sigue.
        rawArchive: rawArchiveFromEnv(process.env as Record<string, string | undefined>),
      });
      // REQ-078: alerta si pasan más de 26 h sin un sync exitoso: log y aviso al PO una vez al día. Si falla, sigue.
      if (guarded.health.alert) {
        console.error('[alerta-sync] sin sync exitoso:', JSON.stringify(guarded.health));
        await avisarSinSync(guarded.health, {
          kv: kvText,
          now,
          avisar: (a) => avisarPO(a, canalesAvisoPODesdeEntorno(process.env, { fetch, sendEmail, log: console.log })),
        }).catch((e) => console.error('[alerta-sync] no se pudo avisar al PO:', (e as Error).message));
      }
      // Con el login bloqueado hoy, reseñas y salidas no intentan entrar (la API bloquea la cuenta).
      if (guarded.action === 'idle' && !guarded.loginBlocked) {
        const reviews = await refreshStaleReviews({ batch: REVIEWS_PER_TICK }, { api, repo: withHourlyStaleList(createReviewRepo(prisma, getD1()), (k, load) => cached(k, { ttlSec: 3600, staleSec: 0 }, load)) /* REQ-11454 */, now });
        const departures = process.env.DEPARTURES_SYNC_ENABLED === 'true'
          ? await runDeparturesStep({ source: freetourSource(api), repo: createDeparturesRepo(getD1() as never), now, batch: DEPARTURES_PER_TICK }).catch((e) => ({ error: (e as Error).message }))
          : 'off';
        // REQ-408 / REQ-409 (taxonomía T2b): recálculo por tandas en las tablas de la 0017, tras TAXONOMY_SYNC_ENABLED (apagada).
        // Necesita la migración 0017 aplicada; si falla, el sync y el sitio siguen igual.
        const taxonomy = taxonomySyncEnabled(process.env as Record<string, string | undefined>)
          ? await runTaxonomyStep({
              repo: createTaxonomyRepo(getD1() as never),
              dict: DEFAULT_DICTIONARY,
              mappings: DEFAULT_MAPPINGS,
              lastSyncAt: (await guardedRepo.lastSuccess())?.finishedAt.toISOString() ?? null,
              now,
              // REQ-751/553/554 (Ola R2): linaje y overrides, tras TAXONOMY_LINEAGE_ENABLED (apagada; requiere 0022 y 0023).
              lineage: taxonomyLineageEnabled(process.env as Record<string, string | undefined>)
                ? { repo: createLineageRepo(getD1() as never), agencyMappings: AGENCY_MAPPINGS }
                : undefined,
            }).catch((e) => ({ error: (e as Error).message }))
          : 'off';
        // REQ-10669 / REQ-10676 (ola D4): clasificación guardada, una fila por tour (migración 0046), tras el valor
        // «guardar» de TAXONOMY_SYNC_ENABLED (apagado). Si falla, el sync y el sitio siguen igual.
        const taxonomyStored = taxonomyStoreMode(process.env as Record<string, string | undefined>).guardar
          ? await runStorePassStep({
              repo: createStoreRepo(getD1() as never),
              dict: DEFAULT_DICTIONARY,
              mappings: DEFAULT_MAPPINGS,
              lastSyncAt: (await guardedRepo.lastSuccess())?.finishedAt.toISOString() ?? null,
              now,
            }).catch((e) => ({ error: (e as Error).message }))
          : 'off';
        // REQ-11722: si el índice del buscador quedó vacío o a medias, se rellena aquí (una revisión por hora).
        const searchIndex = await repairSearchIndex(process.env, getD1, now).catch((e) => ({ error: (e as Error).message }));
        // REQ-11517: un paso secundario con error no se reporta como éxito (queda en los logs del Worker).
        const fallas = fallasSecundarias({ departures, taxonomy, taxonomyStored, searchIndex });
        if (fallas.length > 0) console.error('[sync-tours] pasos secundarios con error:', fallas.join(' | '));
        return NextResponse.json({ success: fallas.length === 0, fallas, ...guarded, reviews, departures, taxonomy, taxonomyStored, searchIndex });
      }
      return NextResponse.json({ success: guarded.action !== 'abort', ...guarded });
    }
    const result = await runSyncStep({
      api,
      repo: createCatalogRepo(prisma, getD1()),
      countries: countries as never,
      now,
      // REQ-048: solo con el buscador nuevo encendido (la migración 0011 ya creó y llenó el índice).
      rebuildSearch: searchRebuilder(process.env, getD1), // REQ-048/365
    });
    if (result.action === 'idle') {
      const reviews = await refreshStaleReviews({ batch: REVIEWS_PER_TICK }, { api, repo: withHourlyStaleList(createReviewRepo(prisma, getD1()), (k, load) => cached(k, { ttlSec: 3600, staleSec: 0 }, load)) /* REQ-11454 */, now });
      // REQ-049: salidas (idiomas y fechas) escalonadas; Freetour pide leer /tours/{id}/events de forma periódica.
      const departures = process.env.DEPARTURES_SYNC_ENABLED === 'true'
        ? await runDeparturesStep({ source: freetourSource(api), repo: createDeparturesRepo(getD1() as never), now, batch: DEPARTURES_PER_TICK }).catch((e) => ({ error: (e as Error).message }))
        : 'off';
      return NextResponse.json({ success: true, ...result, reviews, departures });
    }
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('Cron sync failed:', error);
    return NextResponse.json(
      { error: 'Sync failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
