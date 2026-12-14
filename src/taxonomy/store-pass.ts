/**
 * REQ-10669 / REQ-10676 (ola D4; gate G-D4 «Recalcular al publicar»): un paso por minuto del recálculo de la
 * clasificación guardada, tras TAXONOMY_SYNC_ENABLED con el valor «guardar». Arranca después de cada sync exitoso o
 * cuando se publican reglas nuevas (cambia la versión), revisa los tours activos por tandas y solo reescribe los que
 * cambiaron. Al cerrar compara una muestra guardado contra memoria: si difieren, gana la de memoria, se registra y esa
 * fila se invalida para recalcularse (G-D4). Nunca escribe en Tour, TourTranslation ni Trip. Dependencias por parámetro.
 */
import type { Dictionary, Mapping } from "./schemas/dictionary";
import { DEFAULT_GATES, type Gates } from "./lib/gates";
import { toCatalogClass } from "./lib/publish";
import {
  canonicalTour, fromStored, inputHash, needsWrite, PARITY_SAMPLE, planStorePass, sameClass, STORE_BATCH, STORE_DONE, storedVersion, toStoredRow,
} from "./lib/stored";
import { REGLAS_FIRMA } from "./lib/reglas-firma";
import type { StoreRepo } from "./store-repository";

export interface StorePassDeps {
  repo: StoreRepo;
  dict: Dictionary;
  mappings: Record<string, Mapping>;
  /** Fin del último sync exitoso del catálogo; null si no hay. */
  lastSyncAt: string | null;
  now: Date;
  gates?: Gates;
  firma?: string;
  batch?: number;
  sample?: number;
  newId?: () => string;
  log?: (msg: string) => void;
}

// REQ-10669 / REQ-10676 / REQ-11444
export async function runStorePassStep(d: StorePassDeps) {
  const { repo, dict, mappings } = d;
  const gates = d.gates ?? DEFAULT_GATES;
  const version = storedVersion(dict, mappings, gates, d.firma ?? REGLAS_FIRMA);
  const nowIso = d.now.toISOString();
  const running = await repo.runningPass();
  const plan = planStorePass({ running, lastDone: await repo.lastDone(), lastSyncAt: d.lastSyncAt, version });

  switch (plan.action) {
    case "idle":
      return { action: "idle" as const };
    case "start": {
      if (running) await repo.abortPass(running.id, "reglas nuevas", nowIso);
      const id = (d.newId ?? (() => crypto.randomUUID()))();
      await repo.createPass(id, nowIso, version);
      return { action: "start" as const, passId: id };
    }
    case "tours": {
      const batch = d.batch ?? STORE_BATCH;
      const tours = await repo.toursAfter(plan.pass.cursor, batch);
      const rows = tours.flatMap((t) => {
        const canon = canonicalTour(t);
        const hash = inputHash(canon);
        if (!needsWrite(t.storedVersion == null ? null : { version: t.storedVersion, inputHash: t.storedHash }, version, hash)) return [];
        return [toStoredRow(t.id, toCatalogClass(canon, dict, mappings, gates), version, hash, t.updatedAt == null ? null : String(t.updatedAt), nowIso)];
      });
      if (rows.length) await repo.writeRows(rows);
      const cursor = tours.length < batch ? STORE_DONE : tours[tours.length - 1].id;
      await repo.advance(plan.pass.id, cursor, rows.length, tours.length - rows.length);
      return { action: "tours" as const, passId: plan.pass.id, read: tours.length, written: rows.length, done: cursor === STORE_DONE };
    }
    case "close": {
      // G-D4: guardado contra memoria, fuera de la página. Si difieren gana la memoria: se registra y se invalida la fila.
      const sample = await repo.sample(version, d.sample ?? PARITY_SAMPLE);
      const diff = sample.filter((r) => {
        const stored = fromStored(r, version);
        return !stored || !sameClass(stored, toCatalogClass(canonicalTour(r), dict, mappings, gates));
      }).map((r) => r.id);
      if (diff.length) {
        await repo.invalidate(diff);
        (d.log ?? console.error)(`[taxonomia-guardada] ${diff.length} de ${sample.length} difieren de memoria; se recalculan: ${diff.slice(0, 20).join(", ")}`);
      }
      await repo.finishPass(plan.pass.id, { status: "done", mismatches: diff.length, note: diff.length ? `difieren: ${diff.slice(0, 50).join(",")}` : null, now: nowIso });
      return { action: "close" as const, passId: plan.pass.id, sampled: sample.length, mismatches: diff.length };
    }
  }
}
