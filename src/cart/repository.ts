// I/O · carrito en servidor en D1 (migrations/0038_server_cart.sql). REQ-11163, PR 2 de 4.
// Recibe la base por parámetro; las reglas viven en ./lib/server-store (puras). Solo el dueño lee su carrito.
import { canRead, isOwnerHash, parseStoredLines, type ServerCart } from "./lib/server-store";
import { prefijoCoincide } from "./lib/mila";

export interface Db {
  all<T>(sql: string, ...params: unknown[]): Promise<T[]>;
  /** Devuelve cuántas filas cambió la sentencia (escritura condicionada). */
  run(sql: string, ...params: unknown[]): Promise<number>;
}

interface Row { id: string; ownerHash: string; lines: string }

// REQ-11163
export function createServerCartRepo(db: Db, log: (msg: string) => void = () => {}) {
  return {
    /** Devuelve el carrito solo si la huella coincide; ajeno o inexistente = null (no se distingue, para no filtrar ids). */
    async load(id: string, ownerHash: string): Promise<ServerCart | null> {
      const [row] = await db.all<Row>(`SELECT "id", "ownerHash", "lines" FROM "ServerCart" WHERE "id" = ?`, id);
      if (!row) return null;
      const cart: ServerCart = { id: row.id, ownerHash: row.ownerHash, lines: [], version: row.lines };
      if (!canRead(cart, ownerHash)) return null;
      const { lines, dropped } = parseStoredLines(row.lines);
      if (dropped > 0) log(`ServerCart ${id}: ${dropped} línea(s) descartada(s) al leer`);
      return { ...cart, lines };
    },
    /**
     * REQ-11429: lectura para Mila con el código de lectura (id + inicio de la huella). Solo lee; ajeno o inexistente = null.
     */
    async loadForReader(id: string, prefijo: string): Promise<ServerCart | null> {
      const [row] = await db.all<Row>(`SELECT "id", "ownerHash", "lines" FROM "ServerCart" WHERE "id" = ?`, id);
      if (!row || !prefijoCoincide(row.ownerHash, prefijo)) return null;
      const { lines, dropped } = parseStoredLines(row.lines);
      if (dropped > 0) log(`ServerCart ${id}: ${dropped} línea(s) descartada(s) al leer (Mila)`);
      return { id: row.id, ownerHash: row.ownerHash, lines };
    },
    /**
     * Guarda el carrito completo con escritura condicionada (contra dos peticiones a la vez). Carrito nuevo (sin
     * `version`): solo inserta si el id no existe. Carrito leído: solo actualiza si es del mismo dueño y sus líneas
     * siguen siendo las que se leyeron. Devuelve false si otra petición ganó; quien llama vuelve a leer y reintenta.
     */
    async save(cart: ServerCart, now: string): Promise<boolean> {
      if (!isOwnerHash(cart.ownerHash)) throw new Error("Huella de dueño inválida.");
      const lines = JSON.stringify(cart.lines);
      const changed = cart.version === undefined
        ? await db.run(
          `INSERT INTO "ServerCart" ("id", "ownerHash", "lines", "createdAt", "updatedAt") VALUES (?, ?, ?, ?, ?)
           ON CONFLICT("id") DO NOTHING`,
          cart.id, cart.ownerHash, lines, now, now,
        )
        : await db.run(
          `UPDATE "ServerCart" SET "lines" = ?, "updatedAt" = ? WHERE "id" = ? AND "ownerHash" = ? AND "lines" = ?`,
          lines, now, cart.id, cart.ownerHash, cart.version,
        );
      return changed === 1;
    },
  };
}
