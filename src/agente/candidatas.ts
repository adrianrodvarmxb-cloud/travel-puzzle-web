// REQ-12267 (F69): la búsqueda por teléfono mira todas las solicitudes, no solo las 2000 más nuevas.
import { mismoTelefono } from "./lib/cliente";

interface Prisma { tripRequest: { findMany(q: never): Promise<unknown[]> } }

// shortcut: lee id y teléfono de toda la tabla; con decenas de miles, guardar el teléfono normalizado e indexado.
export async function candidatasPorTelefono<T = unknown>(prisma: Prisma, telefono: string | undefined, select: object): Promise<T[]> {
  if (!telefono) return [];
  const todas = (await prisma.tripRequest.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, phone: true } } as never)) as { id: string; phone: string | null }[];
  const ids = todas.filter((s) => s.phone && mismoTelefono(telefono, s.phone)).map((s) => s.id);
  // D1 admite 100 parámetros por sentencia.
  const lotes = Array.from({ length: Math.ceil(ids.length / 90) }, (_, i) => ids.slice(i * 90, i * 90 + 90));
  return (await Promise.all(lotes.map((l) => prisma.tripRequest.findMany({ where: { id: { in: l } }, select } as never)))).flat() as T[];
}
