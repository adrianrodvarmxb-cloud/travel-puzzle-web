/** I/O · REQ-12495: las compras del carrito de un correo y las piezas que canceló el titular. */
import { createCargoRepo, type AutorizacionLeida } from "@/cart/cargo-repo";
import type { DbReservas } from "@/reservas-proveedor/repo";

// REQ-12495
export async function autorizacionesDe(db: DbReservas, email: string): Promise<AutorizacionLeida[]> {
  const repo = createCargoRepo(db);
  const folios = await db.all<{ folio: string }>(`SELECT "folio" FROM "CarritoAutorizacion" WHERE lower("email")=lower(?) ORDER BY "folio" DESC LIMIT 20`, email);
  const leidas = await Promise.all(folios.map((f) => repo.leer(f.folio)));
  return leidas.filter((a): a is AutorizacionLeida => !!a);
}

// REQ-12495: la marca vive en la solicitud al prestador.
export async function canceladasPorTitular(db: DbReservas, folios: string[]): Promise<Set<string>> {
  if (!folios.length) return new Set();
  const filas = await db.all<{ ref: string }>(`SELECT "ref" FROM "ReservaSolicitud" WHERE "detalle" LIKE '%"canceladaPorCliente"%' AND (${folios.map(() => `"ref" LIKE ?`).join(" OR ")})`, ...folios.map((f) => `${f}-%`));
  return new Set(filas.map((x) => x.ref));
}
