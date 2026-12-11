/**
 * REQ-11185: cruce de identificadores de proveedor. Puro.
 * Cada producto del catálogo debe poder llegar a SU proveedor del directorio (tabla "Proveedor"):
 * - Tours de API (tabla "Tour"): por `providerId`, que debe ser un `Proveedor.id` (freetour, tangol, hotelbeds…).
 * - Viajes de carga manual (tabla "Trip"): por `agencyId`, que debe ser el `Proveedor.agencyId` de un solo proveedor.
 * Sirve para cualquier proveedor, actual o nuevo: no hay lista fija ni «freetour» por omisión.
 */

export interface ProveedorIds { id: string; agencyId: string | null }

export interface CruceIdsInput {
  proveedores: readonly ProveedorIds[];
  /** Valores distintos de Tour.providerId en la base. */
  tourProviders: readonly (string | null)[];
  /** Valores distintos de Trip.agencyId en la base (sin los nulos: viajes propios de Travel Puzzle). */
  tripAgencies: readonly string[];
}

export type ProblemaIds =
  | { tipo: "tour-sin-proveedor"; providerId: string | null }
  | { tipo: "viaje-sin-proveedor"; agencyId: string }
  | { tipo: "agencia-en-dos-proveedores"; agencyId: string; proveedores: string[] };

/** SQL de solo lectura para alimentar el cruce desde D1 (se corre con el conector o `wrangler d1 execute`). */
export const SQL_CRUCE_IDS = {
  proveedores: 'SELECT "id", "agencyId" FROM "Proveedor"',
  tourProviders: 'SELECT DISTINCT "providerId" FROM "Tour"',
  tripAgencies: 'SELECT DISTINCT "agencyId" FROM "Trip" WHERE "agencyId" IS NOT NULL',
} as const;

// REQ-11185
export function cruceIds(input: CruceIdsInput): ProblemaIds[] {
  const ids = new Set(input.proveedores.map((p) => p.id));
  const porAgencia = new Map<string, string[]>();
  for (const p of input.proveedores) if (p.agencyId) porAgencia.set(p.agencyId, [...(porAgencia.get(p.agencyId) ?? []), p.id]);

  const out: ProblemaIds[] = [];
  for (const raw of new Set(input.tourProviders)) {
    const id = (raw ?? "").trim();
    if (!id || !ids.has(id)) out.push({ tipo: "tour-sin-proveedor", providerId: raw });
  }
  for (const a of new Set(input.tripAgencies)) if (!porAgencia.has(a)) out.push({ tipo: "viaje-sin-proveedor", agencyId: a });
  for (const [agencyId, proveedores] of porAgencia) if (proveedores.length > 1) out.push({ tipo: "agencia-en-dos-proveedores", agencyId, proveedores });
  return out;
}
