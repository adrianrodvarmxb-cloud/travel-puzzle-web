/**
 * REQ-10726: corrección puntual de campos de viajes ya cargados, a partir del mismo archivo de imports/. Puro.
 * A diferencia de la carga completa (bulk-import), solo escribe los campos pedidos de una lista cerrada:
 * no toca estado, código, slug, fotos, taxonomía ni dificultad. El id sale de la referencia del operador (idFor).
 */
import { idFor } from "./bulk-import";
import { priceFrom } from "./pricing";

/** Campos que se pueden corregir así. Lista cerrada: agregar uno es una decisión, no un parámetro libre. */
// REQ-11106: «options» (precio por opción) entra a la lista por decisión del PO (R2 de Fantástica China a USD 1,548, 5-12-2026);
// al escribirlo se recalcula «priceFrom» igual que en la carga completa, para que tarjeta y ficha digan lo mismo.
// REQ-11170 (ola 12, 10-12-2026): «extras» (adicionales con precio público) entra para cargar el cruce de adicionales de los
// 7 proveedores de carga manual sin recargar los viajes; se escribe como JSON y no toca «priceFrom».
export const PATCHABLE_FIELDS = ["minPax", "importantInfo", "options", "extras"] as const;
export type PatchableField = (typeof PATCHABLE_FIELDS)[number];

export interface PatchRow { ref: string; trip: Record<string, unknown> }
export interface PatchResult { sql: string[]; ids: string[] }

const q = (v: unknown): string => {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  if (typeof v === "object") return `'${JSON.stringify(v).replace(/'/g, "''")}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
};

// REQ-10726
export function buildFieldPatchSql(rows: PatchRow[], initials: string, fields: readonly string[], agencyId: string): PatchResult {
  const bad = fields.filter((f) => !(PATCHABLE_FIELDS as readonly string[]).includes(f));
  if (bad.length) throw new Error(`Campo no permitido: ${bad.join(", ")}. Permitidos: ${PATCHABLE_FIELDS.join(", ")}`);
  if (!fields.length) throw new Error("Falta al menos un campo");
  const sql: string[] = [];
  const ids: string[] = [];
  for (const row of rows) {
    for (const f of fields) if (!(f in row.trip)) throw new Error(`${row.ref}: el archivo no trae «${f}»`);
    const id = idFor(initials, row.ref);
    ids.push(id);
    const parts = fields.map((f) => `"${f}"=${q(row.trip[f])}`);
    if (fields.includes("options")) {
      // REQ-11106
      const opts = row.trip.options;
      const desde = Array.isArray(opts) ? priceFrom(opts as { adult: number | null }[]) : null;
      if (desde === null) throw new Error(`${row.ref}: «options» sin precio de adulto: no se escribe`);
      parts.push(`"priceFrom"=${desde}`);
    }
    const set = parts.join(",");
    sql.push(`UPDATE "Trip" SET ${set} WHERE "id"=${q(id)} AND "agencyId"=${q(agencyId)};`);
  }
  return { sql, ids };
}

/** REQ-11106: deja solo las referencias pedidas (separadas por coma); vacío = todas. Falla si una no está en el archivo. */
export function filterRefs<T extends { ref: string }>(rows: T[], refs: string): T[] {
  const pedidas = refs.split(",").map((s) => s.trim()).filter(Boolean);
  if (!pedidas.length) return rows;
  const faltan = pedidas.filter((r) => !rows.some((t) => t.ref === r));
  if (faltan.length) throw new Error(`Referencias que no están en el archivo: ${faltan.join(", ")}`);
  return rows.filter((t) => pedidas.includes(t.ref));
}
