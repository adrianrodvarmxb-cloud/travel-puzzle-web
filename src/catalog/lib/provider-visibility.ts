/**
 * Candado 1 del gate C (REQ-1625, REQ-3311): un solo punto decide qué proveedores ve el público.
 *
 * Modelo de los referentes (Viator, GetYourGuide): la copia local del catálogo está completa y el
 * filtro vive en quien sirve las consultas, no en el estado de cada producto. Así, al encender la
 * bandera del proveedor sus tours aparecen sin recargar ni tocar datos de producción.
 *
 * Puro: recibe el entorno por parámetro (DIP). No importa Prisma ni D1.
 */
import { tourProvidersPublicables } from "@/proveedores/lib/publicacion";

export interface ProviderVisibilityEnv {
  TANGOL_ENABLED?: string;
  /** REQ-11172: entradas a partidos de Tangol (proveedor `tangol-partidos`); "true" con preview, humo y OK visual. */
  TANGOL_PARTIDOS_ENABLED?: string;
}

/** Proveedores que siguen tras su bandera. Al agregar uno nuevo, se suma aquí y en ningún otro lado. */
const TRAS_BANDERA: readonly { providerId: string; encendida: (env: ProviderVisibilityEnv) => boolean }[] = [
  { providerId: "tangol", encendida: (env) => env.TANGOL_ENABLED === "true" },
  // REQ-11172: los partidos tienen su propia bandera y además dependen de la de Tangol.
  { providerId: "tangol-partidos", encendida: (env) => env.TANGOL_ENABLED === "true" && env.TANGOL_PARTIDOS_ENABLED === "true" },
];

const SEGURO = /^[A-Za-z0-9_]+$/;
const SEGURO_PROVEEDOR = /^[a-z0-9_-]+$/;

/** Proveedores tras bandera que el público no debe ver ahora mismo (solo por su bandera). */
// REQ-3311
export function hiddenProviders(env: ProviderVisibilityEnv): string[] {
  return TRAS_BANDERA.filter((p) => !p.encendida(env)).map((p) => p.providerId);
}

/**
 * REQ-11437 (candado de publicación, REQ-10623/10625/10628): los únicos `Tour.providerId` que el público ve. Un proveedor
 * entra solo si tiene alta en `src/proveedores/lib/publicacion.ts` que le permita mostrarse Y su bandera (si la tiene)
 * está encendida. Es lista de permitidos, no de ocultos: un proveedor nuevo que llegue a la base sin alta queda fuera
 * aunque alguien encienda algo por error.
 */
// REQ-11437
export function visibleProviders(env: ProviderVisibilityEnv, publicables: readonly string[] = tourProvidersPublicables()): string[] {
  const ocultos = new Set(hiddenProviders(env));
  const out = [...new Set(publicables)].filter((p) => !ocultos.has(p));
  for (const p of out) if (!SEGURO_PROVEEDOR.test(p)) throw new Error(`[catalogo] proveedor inválido: ${p}`);
  return out;
}

/** Fragmento de `where` de Prisma para cualquier lectura de Tour del público. */
// REQ-3311, REQ-11437
export function providerWhere(env: ProviderVisibilityEnv): { providerId: { in: string[] } } {
  return { providerId: { in: visibleProviders(env) } };
}

/** Lo mismo para las consultas en SQL crudo (FTS, destinos, inicio). `tabla` es la tabla o su alias. */
// REQ-3311, REQ-11437
/**
 * REQ-11412: `porId` para consultas que ya buscan por una lista de ids. D1 no tiene estadísticas (sin ANALYZE) y, con
 * `providerId IN (…)`, SQLite prefiere el índice (providerId, externalId) y recorre todos los tours de esos proveedores
 * (~10,300 filas por página del listado, reporte de D1 del 16-12-2026). El `+` unario solo le quita el índice a esa
 * columna: el filtro sigue igual y la búsqueda va por la llave primaria.
 */
export function providerSql(env: ProviderVisibilityEnv, tabla = "Tour", opciones: { porId?: boolean } = {}): string {
  if (!SEGURO.test(tabla.replace(/^"|"$/g, ""))) throw new Error(`[catalogo] tabla o alias inválido: ${tabla}`);
  const visibles = visibleProviders(env);
  if (!visibles.length) return " AND 1 = 0";
  return ` AND ${opciones.porId ? "+" : ""}"${tabla}"."providerId" IN (${visibles.map((p) => `'${p}'`).join(", ")})`; // REQ-11412
}

/**
 * REQ-11412: para lecturas que ya traen la lista exacta de ids (página de /tours). Con `providerId IN (…)` en el `where`
 * de Prisma, D1 (sin ANALYZE) prefiere el índice (providerId, externalId) y lee toda la tabla Tour (~10,348 filas por
 * página, reporte de D1 del 16-12-2026). Se lee por llave primaria sin ese filtro y se aplica el mismo candado aquí.
 */
// REQ-11412
export function soloProveedoresVisibles(env: ProviderVisibilityEnv): (row: { providerId?: string | null }) => boolean {
  const visibles = new Set(visibleProviders(env));
  return (row) => typeof row.providerId === "string" && visibles.has(row.providerId);
}

/** REQ-11437: la lista de permitidos en JSON, para `providerId IN (SELECT value FROM json_each(?))` en SQL con parámetros. */
// REQ-11437
export function visibleProvidersJson(env: ProviderVisibilityEnv): string {
  return JSON.stringify(visibleProviders(env));
}

/** Operaciones de lectura a las que se les pega el filtro (las escrituras no se tocan). */
// REQ-3311
export const READ_OPERATIONS = [
  "findMany", "findFirst", "findFirstOrThrow", "findUnique", "findUniqueOrThrow", "count", "aggregate", "groupBy",
] as const;

/** Pega el filtro de proveedor al `where` que ya traía la consulta, sin perder lo suyo. */
// REQ-3311
export function withProviderFilter<T extends { where?: unknown }>(args: T, env: ProviderVisibilityEnv): T {
  const extra = providerWhere(env);
  const where = (args?.where ?? {}) as Record<string, unknown>;
  // Si la consulta ya pide un proveedor en concreto, manda ella: el sync y las fichas internas siguen funcionando.
  if ("providerId" in where) return args;
  return { ...args, where: { ...where, ...extra } };
}

export interface ExtensionArgs { operation: string; args: unknown; query: (args: unknown) => unknown }

/**
 * Especificación de la extensión de Prisma que esconde a los proveedores tras bandera.
 * Pura y sin importar Prisma, para poder probarla sin base: `src/lib/prisma.ts` solo la entrega a `$extends`.
 */
// REQ-3311
export function providerExtension(env: ProviderVisibilityEnv) {
  const lecturas = new Set<string>(READ_OPERATIONS);
  return {
    name: "visibilidad-por-proveedor",
    query: {
      tour: {
        $allOperations({ operation, args, query }: ExtensionArgs) {
          if (!lecturas.has(operation)) return query(args);
          return query(withProviderFilter(args as { where?: unknown }, env));
        },
      },
    },
  };
}
