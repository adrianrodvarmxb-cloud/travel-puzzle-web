/** REQ-11904: tours cuyo «Desde» exige grupo (id → personas), de las reglas que guarda el sync. Si D1 falla, ninguno. */
import { cached, cacheKey, POLICY } from "@/cache/edge";
import { providerSql, type ProviderVisibilityEnv } from "@/catalog/lib/provider-visibility";
import { getD1 } from "@/lib/prisma";

export type Grupos = Record<string, number>;
type D1 = { prepare(sql: string): { all(): Promise<{ results: Record<string, unknown>[] }> } };

// REQ-11904
export async function leerGrupos(db: D1, env: ProviderVisibilityEnv = {}): Promise<Grupos> {
  const { results } = await db.prepare(`SELECT "id", json_extract("availabilityRules", '$.grupoMin') AS n FROM "Tour" WHERE "providerId" = 'tangol' AND instr("availabilityRules", '"grupoMin"') > 0 AND json_valid("availabilityRules")${providerSql(env, "Tour")}`).all();
  return Object.fromEntries(results.map((r) => [String(r.id), Number(r.n)]));
}

// REQ-11904
export async function loadGrupos(): Promise<Grupos> {
  try {
    return await cached(cacheKey("grupos", {}), POLICY.home, () => leerGrupos(getD1() as never, process.env as ProviderVisibilityEnv));
  } catch (e) {
    console.error("[tours] precios de grupo:", (e as Error).message);
    return {};
  }
}

/** Pone `grupoMin` a las tarjetas que lo tienen. */
export const conGrupo = <T extends { id: string }>(tours: readonly T[], grupos: Grupos): (T & { grupoMin?: number })[] => tours.map((t) => (grupos[t.id] ? { ...t, grupoMin: grupos[t.id] } : t));
