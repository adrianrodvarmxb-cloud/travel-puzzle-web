/**
 * REQ-11143 · Ola 8, paso previo al PR 4c-ii (frente #535): los viajeros de una reserva de Tangol se guardan también
 * de forma estructurada en `TripRequest.notes`, en una sola «línea de máquina», para que `MakeBooking` reciba nombre y
 * apellido por separado sin adivinar dónde corta («Ana María Pérez López»). Sin migración (G11 = A: sin tabla nueva).
 * La línea legible de REQ-10964 se queda igual para el equipo. Puro: sin base ni Tangol.
 * Si la línea falta o no es válida (p. ej., alguien editó la nota a mano), `parseTravellersLine` da null y la reserva
 * se hace a mano: nunca se inventa un nombre.
 */
import { z } from "zod";
import type { TangolTraveller } from "./tangol-details";

export const TRAVELLERS_TAG = "[viajeros-v1]";

const fila = z.object({
  k: z.enum(["adult", "child", "infant"]),
  f: z.string().trim().min(1).max(80),
  l: z.string().trim().min(1).max(80),
  a: z.number().int().min(0).max(120).nullable(),
  b: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), // REQ-11769: las notas anteriores no la traen
});
const lista = z.array(fila).min(1).max(50);

/** Una línea, sin saltos: la etiqueta y el JSON de los viajeros (claves cortas). */
// REQ-11143
export function travellersMachineLine(travellers: readonly TangolTraveller[]): string {
  const datos = travellers.map((t) => ({ k: t.kind, f: t.firstName, l: t.lastName, a: t.age, ...(t.birthDate ? { b: t.birthDate } : {}) }));
  return `${TRAVELLERS_TAG} ${JSON.stringify(datos)}`;
}

/** Lee la línea de máquina de una nota; ausente, ilegible o inválida → null. */
// REQ-11143
export function parseTravellersLine(notes: string): TangolTraveller[] | null {
  const linea = notes.split("\n").find((l) => l.startsWith(TRAVELLERS_TAG));
  if (!linea) return null;
  let crudo: unknown;
  try {
    crudo = JSON.parse(linea.slice(TRAVELLERS_TAG.length).trim());
  } catch {
    return null;
  }
  const r = lista.safeParse(crudo);
  if (!r.success) return null;
  return r.data.map((t) => ({ kind: t.k, firstName: t.f, lastName: t.l, age: t.a, ...(t.b ? { birthDate: t.b } : {}) }));
}
