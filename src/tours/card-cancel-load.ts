/** REQ-11140: raíz de I/O de «Cancelación gratis» en el listado (un SELECT por página, por id). Si D1 falla, sin etiquetas. */
import { providerSql, type ProviderVisibilityEnv } from "@/catalog/lib/provider-visibility";
import { freeCancelIds } from "./lib/card-cancel";

type D1 = { prepare(sql: string): { bind(...v: unknown[]): { all(): Promise<{ results: Record<string, unknown>[] }> } } };

// REQ-11140
export async function loadFreeCancelIds(db: D1, ids: string[], env: ProviderVisibilityEnv): Promise<string[]> {
  if (!ids.length) return [];
  try {
    const sql = `SELECT "id", "availabilityRules", "cancellationPolicy" FROM "Tour" WHERE "id" IN (${ids.map((_, i) => `?${i + 1}`).join(", ")})${providerSql(env)}`;
    return freeCancelIds((await db.prepare(sql).bind(...ids).all()).results);
  } catch (e) {
    console.error("[tours] cancelación de tarjetas:", (e as Error).message);
    return [];
  }
}
