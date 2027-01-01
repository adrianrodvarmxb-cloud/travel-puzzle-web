/**
 * REQ-12470 (sirve a REQ-11109): páginas de viajes publicados para el cron de traducciones. Con OFFSET, D1 leía y
 * contaba las filas saltadas; aquí la lista de ids se guarda una hora y cada página lee solo sus filas por llave.
 */
import type { PrismaClient, Trip } from "@prisma/client";

// REQ-12470
export function lectorViajes(db: Pick<PrismaClient, "trip">, cachear: (load: () => Promise<string[]>) => Promise<string[]>) {
  const ids = () => cachear(async () =>
    (await db.trip.findMany({ where: { status: "published" }, orderBy: { id: "asc" }, select: { id: true } })).map((r) => r.id));
  return {
    contar: async () => (await ids()).length,
    async filas(offset: number, limit: number): Promise<Trip[]> {
      const pagina = (await ids()).slice(offset, offset + limit);
      if (!pagina.length) return [];
      // El estado se filtra aquí: con «status» en el WHERE, D1 puede entrar por ese índice y volver a leer todo.
      return (await db.trip.findMany({ where: { id: { in: pagina } }, orderBy: { id: "asc" } })).filter((t) => t.status === "published");
    },
  };
}
