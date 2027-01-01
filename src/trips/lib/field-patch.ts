/**
 * REQ-10726: corrección puntual de campos de viajes ya cargados, a partir del mismo archivo de imports/. Puro.
 * A diferencia de la carga completa (bulk-import), solo escribe los campos pedidos de una lista cerrada:
 * no toca estado, código, slug, fotos, taxonomía ni dificultad. El id sale de la referencia del operador (idFor).
 */
import { idFor } from "./bulk-import";
import { EDITADO } from "./editado";
import { priceFrom } from "./pricing";

/** Campos que se pueden corregir así. Lista cerrada: agregar uno es una decisión, no un parámetro libre. */
// REQ-11106: «options» (precio por opción) entra a la lista por decisión del PO (R2 de Fantástica China a USD 1,548, 5-12-2026);
// al escribirlo se recalcula «priceFrom» igual que en la carga completa, para que tarjeta y ficha digan lo mismo.
// REQ-11170 (ola 12, 10-12-2026): «extras» (adicionales con precio público) entra para cargar el cruce de adicionales de los
// 7 proveedores de carga manual sin recargar los viajes; se escribe como JSON y no toca «priceFrom».
// REQ-11331 (PO, 12-12-2026: «Sí, corregir y publicar», fichas de Destino Colombia): «minNoticeHours» (anticipación mínima),
// «cancellation» (política, con su nota opcional) y «excludes» (no incluye) entran a la lista; se escriben tal cual (JSON los dos últimos).
// REQ-12400 (Adri, 31-12-2026: «Sí, recargarlos»): «itinerary» y «endPoint» entran para llevar a la base los textos corregidos.
// REQ-11836 (Adri, 22-12-2026: edades según cada proveedor): «priceNote» entra para quitar «Edad de niño: se confirma al reservar».
export const PATCHABLE_FIELDS = ["minPax", "priceNote", "importantInfo", "options", "extras", "minNoticeHours", "cancellation", "excludes", "itinerary", "endPoint"] as const;
export type PatchableField = (typeof PATCHABLE_FIELDS)[number];

/** REQ-11835: `id` = el id real del viaje cuando no se cargó con `idFor` (Big Bus se dio de alta a mano en el panel). */
export interface PatchRow { ref: string; id?: string; trip: Record<string, unknown> }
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
    checkShape(row.ref, row.trip, fields); // REQ-11331
    const id = row.id ?? idFor(initials, row.ref); // REQ-11835
    ids.push(id);
    const parts = fields.map((f) => `"${f}"=${q(row.trip[f])}`);
    if (fields.includes("options")) {
      // REQ-11106
      const opts = row.trip.options;
      const desde = Array.isArray(opts) ? priceFrom(opts as { adult: number | null }[]) : null;
      if (desde === null) throw new Error(`${row.ref}: «options» sin precio de adulto: no se escribe`);
      parts.push(`"priceFrom"=${desde}`);
    }
    const set = [...parts, EDITADO].join(","); // REQ-11454
    sql.push(`UPDATE "Trip" SET ${set} WHERE "id"=${q(id)} AND "agencyId"=${q(agencyId)};`);
  }
  return { sql, ids };
}

/** REQ-11331: forma mínima de los campos nuevos antes de escribir (el contrato de ingesta ya valida el viaje completo). */
// REQ-11331
function checkShape(ref: string, trip: Record<string, unknown>, fields: readonly string[]): void {
  if (fields.includes("minNoticeHours")) {
    const h = trip.minNoticeHours;
    if (typeof h !== "number" || !Number.isInteger(h) || h < 0 || h > 24 * 60) throw new Error(`${ref}: «minNoticeHours» inválido`);
  }
  if (fields.includes("priceNote") && typeof trip.priceNote !== "string") throw new Error(`${ref}: «priceNote» debe ser texto`); // REQ-11836
  if (fields.includes("endPoint") && typeof trip.endPoint !== "string") throw new Error(`${ref}: «endPoint» debe ser texto`); // REQ-12400
  if (fields.includes("itinerary")) {
    // REQ-12400
    const x = trip.itinerary;
    if (!Array.isArray(x) || !x.length || !x.every((d) => typeof d?.title === "string" && typeof d?.text === "string")) throw new Error(`${ref}: «itinerary» inválido (title y text)`);
  }
  if (fields.includes("excludes")) {
    const x = trip.excludes;
    if (!Array.isArray(x) || !x.every((e) => typeof e === "string" && e.trim() !== "")) throw new Error(`${ref}: «excludes» debe ser una lista de textos`);
  }
  if (fields.includes("cancellation")) {
    const c = trip.cancellation as { type?: unknown; tiers?: unknown; note?: unknown; noteEn?: unknown } | null;
    const ok = !!c && typeof c === "object" && ["standard", "custom", "none"].includes(String(c.type)) && Array.isArray(c.tiers)
      && (c.note === undefined || typeof c.note === "string") && (c.noteEn === undefined || typeof c.noteEn === "string");
    if (!ok) throw new Error(`${ref}: «cancellation» inválida (type, tiers y nota opcional)`);
  }
}

/** REQ-11106: deja solo las referencias pedidas (separadas por coma); vacío = todas. Falla si una no está en el archivo. */
export function filterRefs<T extends { ref: string }>(rows: T[], refs: string): T[] {
  const pedidas = refs.split(",").map((s) => s.trim()).filter(Boolean);
  if (!pedidas.length) return rows;
  const faltan = pedidas.filter((r) => !rows.some((t) => t.ref === r));
  if (faltan.length) throw new Error(`Referencias que no están en el archivo: ${faltan.join(", ")}`);
  return rows.filter((t) => pedidas.includes(t.ref));
}
