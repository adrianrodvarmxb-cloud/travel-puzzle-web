/**
 * REQ-10844 · Fuente del modelo de la ficha para tours de Tangol (raíz del dominio: orquesta, no calcula).
 * Decisión 40 (REQ-10617): Mila ve e informa sobre los tours de Tangol desde ya; decisión 39 (REQ-10616): desde el
 * modelo común. Pasos:
 * 1. pide la fila de `Tour` por slug a la dependencia inyectada (en producción, Prisma público: el filtro de proveedores
 *    tras bandera ya viene puesto, REQ-3311; un tour apagado o retirado no existe para nadie);
 * 2. pide la fila práctica (columnas 0031/0032, SQL aparte); si falla, sigue sin ella y lo registra (regla 7);
 * 3. arma el modelo con `tourFichaModel` (REQ-10843; otro proveedor → null → not-found; FREETOUR solo si `opts.freetour`
 *    lo pide, REQ-10973: lo pide la ficha pública con su bandera encendida, nunca Mila ni la reserva);
 * 4. lo pasa por `loadFicha` (REQ-10827): esquema, mínimo de calidad y hora de lectura.
 * Recibe la base, las banderas y el reloj por parámetro (DIP); nunca importa Prisma ni lee `process.env` aquí.
 */
import { loadFicha, loadFlags, type LoadResult } from "./load";
import { tourFichaModel, tourFichaPath, type TourRowWithRelations } from "./lib/tour-input";
import type { FichaLang } from "./lib/model";
import type { TourOptionRecord } from "./lib/option-records";
import { practicaDeFila, SQL_LEER_PRACTICA, type PracticaTraducida } from "@/traducciones/lib/practica"; // REQ-11704

export interface TourFichaDeps {
  /** Fila de `Tour` publicada (con traducciones, ciudad y país), o null. */
  tourBySlug(slug: string): Promise<TourRowWithRelations | null>;
  /** Columnas 0031/0032 del tour, o null si no están. */
  practicalRow(tourId: string): Promise<Record<string, unknown> | null>;
  /** REQ-10944: filas de `TourOption` (0036); opcional, [] si la tabla no está. */
  optionRows?(tourId: string): Promise<readonly TourOptionRecord[]>;
  /** REQ-11704: piezas prácticas de Tangol traducidas a un idioma (tabla de su migración); opcional, null si no hay. */
  practicaRow?(tourId: string, lang: string): Promise<PracticaTraducida | null>;
  env: Record<string, string | undefined>;
  now: () => Date;
  log?: (event: { kind: "invalid" | "hidden" | "practical" | "options"; reason: string }) => void;
}

export interface TourFichaLoaded {
  load: LoadResult;
  /** Proveedor de la fila (`tangol`, …); la ventana del agente filtra por proveedor encendido (REQ-148). */
  providerId: string | null;
  /** Ruta pública de la ficha (`/destinos/<pais>/<ciudad>/<slug>`); null si no se encontró o no se armó. */
  path: string | null;
}

/** Opciones de la carga. REQ-10973: `freetour` monta el adaptador de FREETOUR; por omisión no (decisión 42). */
export interface TourFichaLoadOptions { freetour?: boolean }

// REQ-10844, REQ-10973
export async function loadTourFicha(deps: TourFichaDeps, slug: string, lang: FichaLang, opts: TourFichaLoadOptions = {}): Promise<TourFichaLoaded> {
  let providerId: string | null = null;
  let path: string | null = null;
  const source = async () => {
    const t = await deps.tourBySlug(slug);
    if (!t) return null;
    providerId = (t.providerId ?? "").trim().toLowerCase() || null;
    let practical: Record<string, unknown> | null = null;
    try {
      practical = await deps.practicalRow(t.id);
    } catch (e) {
      deps.log?.({ kind: "practical", reason: (e as Error).message });
    }
    let options: readonly TourOptionRecord[] = [];
    if (deps.optionRows) {
      try {
        options = await deps.optionRows(t.id);
      } catch (e) {
        deps.log?.({ kind: "options", reason: (e as Error).message });
      }
    }
    // REQ-11704: fuera del español, las piezas prácticas traducidas si ya existen; si falla o no hay, el español (regla 7).
    const practica = lang !== "es" && deps.practicaRow ? await deps.practicaRow(t.id, lang).catch(() => null) : null;
    const model = tourFichaModel({ tour: t, practical, options, practica }, { lang, env: deps.env, freetour: opts.freetour === true }); // REQ-10973
    if (model) path = tourFichaPath(t);
    return model;
  };
  const load = await loadFicha({ source, flags: loadFlags(deps.env), now: deps.now, log: deps.log });
  return { load, providerId, path };
}

/** Dependencias reales (D1 por Prisma público y la lectura práctica por SQL). */
// REQ-10844
export async function tourFichaDeps(): Promise<TourFichaDeps> {
  const { getPrisma, getD1 } = await import("@/lib/prisma");
  const { scrubTourRow } = await import("@/tours/lib/provider-text");
  const { loadPracticalRow } = await import("@/tours/practical-load");
  const { loadTourOptions } = await import("@/tours/options-load");
  const env = process.env as Record<string, string | undefined>;
  return {
    tourBySlug: async (slug) => {
      const row = await getPrisma().tour.findFirst({
        where: { slug, isActive: true },
        include: { translations: true, city: true, country: true },
      });
      if (!row) return null;
      // `syncStatus` (0014) no está en el esquema de Prisma: un tour retirado del catálogo no existe (misma regla que /destinos, REQ-088).
      const st = await (getD1() as { prepare(sql: string): { bind(...v: unknown[]): { first(): Promise<Record<string, unknown> | null> } } })
        .prepare('SELECT "syncStatus" FROM "Tour" WHERE "id" = ?1').bind(row.id).first().catch(() => null);
      if (st?.syncStatus === "removed") return null;
      // Decimal → número y sin el texto del proveedor que no debe viajar (REQ-1243), como la ficha pública.
      return JSON.parse(JSON.stringify(scrubTourRow(row), (_k, v) => (v && typeof v === "object" && "toNumber" in v ? (v as { toNumber(): number }).toNumber() : v))) as TourRowWithRelations;
    },
    practicalRow: (tourId) => loadPracticalRow(getD1() as never, tourId, env),
    optionRows: (tourId) => loadTourOptions(getD1() as never, tourId), // REQ-10944
    // REQ-11704: una fila por llave primaria; sin la tabla (migración sin aplicar), null.
    practicaRow: async (tourId, lang) => practicaDeFila(await (getD1() as { prepare(sql: string): { bind(...v: unknown[]): { first(): Promise<Record<string, unknown> | null> } } })
      .prepare(SQL_LEER_PRACTICA).bind(tourId, lang).first().catch(() => null)),
    env,
    now: () => new Date(),
    log: (e) => console.warn(`[ficha] tour (${e.kind}):`, e.reason),
  };
}
