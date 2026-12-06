import { nombreDeRelleno } from "./lib/placeholder-city";
import type { TourAPI } from "@/types";
import { planSyncStep, type SyncState } from "./lib/sync-plan";
import { toTourRows, cityIdsOf, countryRows, placeholderCountry, LANGUAGES, type TourRow, type TranslationRow } from "./lib/tour-rows";

/** Lo que la sincronización necesita de la base de datos (implementado con Prisma en repository.ts). */
export interface CatalogRepo {
  getState(): Promise<SyncState | null>;
  saveState(state: Partial<SyncState> & { lastSyncAt?: Date; toursCount?: number }): Promise<void>;
  existingCityIds(ids: number[]): Promise<number[]>;
  existingCountryIds(ids: number[]): Promise<number[]>;
  /** REQ-3462: `iso2` es opcional; cuando viene se escribe, y el guardado nunca se borra. */
  upsertCountries(rows: { id: number; code: string; iso2?: string | null; translations: Record<string, string> }[]): Promise<void>;
  upsertCities(rows: { id: number; countryId: number; translations: Record<string, string> }[]): Promise<void>;
  upsertTours(rows: { tour: TourRow; translations: TranslationRow[] }[]): Promise<void>;
  deactivateNotSeenSince(date: Date): Promise<number>;
}

interface Deps {
  api: { get(path: string): Promise<any> };
  repo: CatalogRepo;
  /** Lista de data/countries.json (no hace falta pedirla a la API). */
  countries: Parameters<typeof countryRows>[0];
  now: Date;
  /** REQ-048: rehace el índice FTS5 al cerrar la corrida (opcional). */
  rebuildSearch?: () => Promise<void>;
}

/**
 * Una ejecución del cron: procesa como máximo UNA página del catálogo.
 * Devuelve qué hizo, para registrarlo en los logs.
 */
export async function runSyncStep({ api, repo, countries, now, rebuildSearch }: Deps) {
  const state = await repo.getState();
  const step = planSyncStep(state, now);

  if (step.action === "idle") return step;

  if (step.action === "finish") {
    const deactivated = await repo.deactivateNotSeenSince(state!.runStartedAt!);
    await repo.saveState({ status: "completed", lastSyncAt: now });
    // REQ-048: el índice de búsqueda se rehace con el catálogo ya cerrado; si falla, se queda el anterior.
    let searchIndex: "ok" | "error" | "skipped" = "skipped";
    if (rebuildSearch) {
      try { await rebuildSearch(); searchIndex = "ok"; } catch (e) { console.error("[busqueda] no se rehízo el índice:", (e as Error).message); searchIndex = "error"; }
    }
    return { action: "finish" as const, deactivated, searchIndex };
  }

  const runStartedAt = step.action === "start" ? now : state!.runStartedAt!;
  try {
    const body = await api.get(`/tours?page=${step.page}`);
    const tours: TourAPI[] = body.data.tours;
    const totalPages: number = body.data.totalPages;

    const allCountries = countryRows(countries);
    if (step.action === "start") {
      await repo.upsertCountries(allCountries);
    }

    await ensurePlaces({ api, repo, tours, allCountries });

    await repo.upsertTours(tours.map((t) => toTourRows(t, runStartedAt)));
    await repo.saveState({ status: "in_progress", nextPage: step.page + 1, totalPages, runStartedAt, lastSyncAt: now });
    return { action: step.action, page: step.page, totalPages, tours: tours.length };
  } catch (error) {
    await repo.saveState({ status: "failed", nextPage: step.page, runStartedAt, lastSyncAt: now });
    throw error;
  }
}

type PlacesRepo = Pick<CatalogRepo, "existingCityIds" | "existingCountryIds" | "upsertCountries" | "upsertCities">;

/**
 * Antes de guardar tours, sus países y ciudades deben existir (llaves foráneas).
 * Solo agrega lo que falta; las ciudades se piden a la API solo si aún no existen.
 * La usan el sync de hoy y el sync blindado.
 * REQ-130: una ciudad que ya existe nunca se reescribe; un nombre corregido a mano (Moscatel → Mascate) sobrevive al sync.
 */
export async function ensurePlaces({ api, repo, tours, allCountries }: {
  api: Deps["api"];
  repo: PlacesRepo;
  tours: Pick<TourAPI, "cityId" | "countryId">[];
  allCountries: ReturnType<typeof countryRows>;
}) {
  // Ciudades: solo se piden a la API las que aún no existen.
  const byCountry = cityIdsOf(tours);

  // Antes de las ciudades, cada país de esta página debe existir (la ciudad apunta a su país).
  const neededCountries = [...byCountry.keys()];
  const savedCountries = new Set(await repo.existingCountryIds(neededCountries));
  const missingCountries = neededCountries.filter((id) => !savedCountries.has(id));
  if (missingCountries.length > 0) {
    const known = new Map(allCountries.map((c) => [c.id, c]));
    await repo.upsertCountries(missingCountries.map((id) => known.get(id) ?? placeholderCountry(id)));
  }
  const existing = new Set(await repo.existingCityIds([...byCountry.values()].flat()));
  for (const [countryId, cityIds] of byCountry) {
    const missing = cityIds.filter((id) => !existing.has(id));
    if (missing.length === 0) continue;
    const cities = await api.get(`/cities/${countryId}`).then((r) => r.data as { id: number; title: Record<string, string> }[]).catch(() => []);
    const names = new Map(cities.map((c) => [c.id, c.title]));
    await repo.upsertCities(
      missing.map((id) => ({
        id,
        countryId,
        translations: Object.fromEntries(LANGUAGES.map((l) => [l, names.get(id)?.[l] || nombreDeRelleno(id)])),
      }))
    );
    // REQ-11052: queda constancia de las que siguen sin nombre (se repiden en el siguiente sync).
    const sinNombre = missing.filter((id) => !names.has(id));
    if (sinNombre.length) console.error(`[sync] ciudades sin nombre del país ${countryId}: ${sinNombre.join(", ")} (se repiden en el próximo sync)`);
  }
}
