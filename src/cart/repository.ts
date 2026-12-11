// I/O · carrito en servidor en D1 (migrations/0038_server_cart.sql). REQ-11163, PR 2 de 4.
// Recibe la base por parámetro; las reglas viven en ./lib/server-store (puras). Solo el dueño lee su carrito.
import { canRead, isOwnerHash, parseStoredLines, type ServerCart } from "./lib/server-store";

export interface Db {
  all<T>(sql: string, ...params: unknown[]): Promise<T[]>;
  run(sql: string, ...params: unknown[]): Promise<void>;
}

interface Row { id: string; ownerHash: string; lines: string }

// REQ-11163
export function createServerCartRepo(db: Db, log: (msg: string) => void = () => {}) {
  return {
    /** Devuelve el carrito solo si la huella coincide; ajeno o inexistente = null (no se distingue, para no filtrar ids). */
    async load(id: string, ownerHash: string): Promise<ServerCart | null> {
      const [row] = await db.all<Row>(`SELECT "id", "ownerHash", "lines" FROM "ServerCart" WHERE "id" = ?`, id);
      if (!row) return null;
      const cart: ServerCart = { id: row.id, ownerHash: row.ownerHash, lines: [] };
      if (!canRead(cart, ownerHash)) return null;
      const { lines, dropped } = parseStoredLines(row.lines);
      if (dropped > 0) log(`ServerCart ${id}: ${dropped} línea(s) descartada(s) al leer`);
      return { ...cart, lines };
    },
    /** Guarda el carrito completo. Si la fila existe con otro dueño, no la pisa. */
    async save(cart: ServerCart, now: string): Promise<void> {
      if (!isOwnerHash(cart.ownerHash)) throw new Error("Huella de dueño inválida.");
      await db.run(
        `INSERT INTO "ServerCart" ("id", "ownerHash", "lines", "createdAt", "updatedAt") VALUES (?, ?, ?, ?, ?)
         ON CONFLICT("id") DO UPDATE SET "lines" = excluded."lines", "updatedAt" = excluded."updatedAt"
         WHERE "ServerCart"."ownerHash" = excluded."ownerHash"`,
        cart.id, cart.ownerHash, JSON.stringify(cart.lines), now, now,
      );
    },
  };
}
