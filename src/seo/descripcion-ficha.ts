/**
 * REQ-11519: lee la description propia de una ficha (una fila por llave primaria). Recibe la lectura por parámetro.
 * Si no hay, es la marca vacía, la tabla aún no existe o D1 falla: null, y la ficha sigue con la description de siempre.
 */
import { descripcionGuardada, SQL_LEER } from "./lib/descripcion-propia";

export type LeerFila = (sql: string, ...v: unknown[]) => Promise<Record<string, unknown> | null>;

// REQ-11519
export async function descripcionPropia(tourId: string, lang: string, leer: LeerFila): Promise<string | null> {
  if (!tourId) return null;
  try {
    return descripcionGuardada(await leer(SQL_LEER, tourId, lang));
  } catch {
    return null;
  }
}

/** Lectura real con el binding de D1 (solo para las páginas). */
export async function leerD1(sql: string, ...v: unknown[]): Promise<Record<string, unknown> | null> {
  const { getD1 } = await import("@/lib/prisma");
  const db = getD1() as unknown as { prepare(s: string): { bind(...x: unknown[]): { first(): Promise<Record<string, unknown> | null> } } };
  return db.prepare(sql).bind(...v).first();
}
