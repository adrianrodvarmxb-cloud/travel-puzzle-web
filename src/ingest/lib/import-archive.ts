/**
 * REQ-745: copia exacta de los imports por archivo (imports/*.json) y de su documento original. Puro.
 * Guarda el item COMPLETO tal cual está en el archivo (ref, status, hold, source, taxonomia, photos, trip, …), no solo lo
 * que el gestor acepta. Lo corre src/scripts/import-trips.ts: escribe los objetos y el SQL del índice en una carpeta
 * local que NO se sube como artefacto; el workflow solo los sube a R2 privado con escribir=true y la bandera encendida.
 */
import { planArchive, type ArchivePlan, type ProviderRecordRow } from "./archive-plan";
import { sha256Hex } from "./raw-hash";
import { sourceKey } from "./raw-keys";
import { idFor } from "@/trips/lib/bulk-import";
import { declaredOf, originalOf } from "./originals";
import bigbus from "@/octo/data/bigbus-ciudades.json";

/** Código del viaje de Big Bus por ref de ciudad (NYC → BBT-US-M01-001). */
const CODIGO_BIGBUS = new Map(Object.entries(bigbus._codigos).map(([codigo, ref]) => [ref, codigo]));

/** Agency.id del archivo de carga → proveedor (mapeo de taxonomía y prefijo de R2). */
export const AGENCY_PROVIDER: Record<string, string> = {
  "ag-ext": "extime",
  "ag-exe": "exoticescapes",
  "ag-bbt": "bigbus",
  "ag-iwp": "incaworld",
  "ag-dco": "destinocolombia",
  "ag-fch": "fantasticachina",
  "ag-tas": "turismoasiatico",
};

export function providerOfAgency(agencyId: string): string | null {
  return AGENCY_PROVIDER[agencyId] ?? null;
}

export interface ImportBundleLike {
  agency: { id: string; initials: string };
  trips: { ref: string; source?: unknown; taxonomia?: unknown; original?: { pagina?: unknown; categoria?: unknown } }[];
}

export interface SourceDocument { key: string; provider: string; fileName: string; sha256: string; bytes: number; contentType: string; receivedAt: string; data: Uint8Array }

const TYPES: Record<string, string> = { ".pdf": "application/pdf", ".html": "text/html", ".htm": "text/html", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".json": "application/json", ".txt": "text/plain" };

// REQ-745
export async function documentFor(provider: string, fileName: string, data: Uint8Array, now: Date): Promise<SourceDocument> {
  const sha256 = await sha256Hex(data);
  const key = sourceKey(provider, fileName, sha256);
  const ext = (/\.[a-z0-9]+$/.exec(key)?.[0] ?? "").toLowerCase();
  return { key, provider, fileName, sha256, bytes: data.length, contentType: TYPES[ext] ?? "application/octet-stream", receivedAt: now.toISOString(), data };
}

// REQ-745
export async function planImportArchive(
  bundle: ImportBundleLike, ctx: { runId: string; now: Date; doc?: SourceDocument | null; docsByRef?: Map<string, { key: string; page: number | null }> },
): Promise<ArchivePlan & { provider: string }> {
  const provider = providerOfAgency(bundle.agency.id);
  if (!provider) throw new Error(`agencia ${bundle.agency.id} sin proveedor declarado (src/ingest/lib/import-archive.ts)`);
  const items = bundle.trips.map((e) => ({
    externalId: e.ref,
    body: e,
    experience: { kind: "trip" as const, id: idFor(bundle.agency.initials, e.ref) },
    sourceRef: typeof e.source === "string" ? e.source : null,
    // REQ-766: en el respaldo retroactivo cada viaje apunta a SU documento (y página) si se encontró.
    sourceDocKey: ctx.docsByRef?.get(e.ref)?.key ?? ctx.doc?.key ?? null,
    sourcePage: typeof e.original?.pagina === "number" ? e.original.pagina : ctx.docsByRef?.get(e.ref)?.page ?? null,
    original: originalOf(provider, e), // REQ-753
    declared: declaredOf(e), // REQ-754
  }));
  // Sin leer D1: el SQL es idempotente (ON CONFLICT) y una versión que vuelve solo actualiza lastSeenAt.
  const plan = await planArchive(provider, items, new Map(), { runId: ctx.runId, now: ctx.now.toISOString() });
  return { ...plan, provider };
}

const q = (v: unknown): string => (v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const COLS = ["id", "provider", "externalId", "experienceKind", "experienceId", "rawHash", "r2Key", "bytes", "schemaOk", "fetchedAt", "lastSeenAt", "providerUpdatedAt", "sourceRef", "sourceDocKey", "sourcePage", "originalField", "originalCategory", "declaredTaxonomy", "runId"] as const;

/** SQL del índice (tabla ProviderRecord de la migración propuesta 0022). Idempotente. */
// REQ-745
export function recordSql(rows: ProviderRecordRow[], doc?: SourceDocument | null): string[] {
  const out: string[] = [];
  if (doc) {
    out.push(`INSERT INTO "ProviderDocument" ("key","provider","fileName","sha256","bytes","contentType","receivedAt") VALUES (${[doc.key, doc.provider, doc.fileName, doc.sha256, doc.bytes, doc.contentType, doc.receivedAt].map(q).join(",")}) ON CONFLICT("key") DO NOTHING;`);
  }
  for (const r of rows) {
    out.push(`INSERT INTO "ProviderRecord" (${COLS.map((c) => `"${c}"`).join(",")}) VALUES (${COLS.map((c) => q(r[c])).join(",")}) ON CONFLICT("provider","externalId","rawHash") DO UPDATE SET "lastSeenAt"=excluded."lastSeenAt","runId"=excluded."runId";`);
    // REQ-10576: los viajes de Big Bus se crearon con id al azar, no con `idFor`: se ligan por su código, que sí es estable.
    const codigo = r.provider === "bigbus" ? CODIGO_BIGBUS.get(r.externalId) : undefined;
    if (codigo) out.push(`UPDATE "ProviderRecord" SET "experienceId"=(SELECT "id" FROM "Trip" WHERE "code"=${q(codigo)}) WHERE "provider"='bigbus' AND "externalId"=${q(r.externalId)} AND EXISTS (SELECT 1 FROM "Trip" WHERE "code"=${q(codigo)});`);
  }
  return out;
}
