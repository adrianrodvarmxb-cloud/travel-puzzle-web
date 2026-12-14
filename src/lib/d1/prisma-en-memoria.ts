/**
 * REQ-11394 · Solo para pruebas: Prisma real (adaptador de D1) sobre una base SQLite en memoria (`node:sqlite`) con TODAS
 * las migraciones del repo, para ver el SQL exacto que manda Prisma y su plan (`EXPLAIN QUERY PLAN`) con los mismos
 * índices que producción. Guarda cada consulta en `sql`. No lo importa el código de producción.
 */
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";

interface Stmt { all: (...v: unknown[]) => Record<string, unknown>[]; run: (...v: unknown[]) => { changes: number | bigint }; columns: () => { name: string }[] }
export interface SqliteDb { exec: (s: string) => void; prepare: (s: string) => Stmt }

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => SqliteDb };

/** Base en memoria con todas las migraciones, en orden. */
export function baseConMigraciones(): SqliteDb {
  const d = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) d.exec(readFileSync(`migrations/${f}`, "utf8"));
  return d;
}

/** PrismaClient sobre la base, con la bitácora del SQL que corrió (en orden). */
// REQ-11394
export function prismaEnMemoria(d: SqliteDb): { prisma: PrismaClient; sql: { text: string; args: unknown[] }[] } {
  const sql: { text: string; args: unknown[] }[] = [];
  const d1 = {
    prepare: (text: string) => ({
      bind: (...args: unknown[]) => ({
        raw: async () => {
          sql.push({ text, args });
          const st = d.prepare(text);
          const cols = st.columns().map((c) => c.name);
          return [cols, ...st.all(...args).map((r) => cols.map((c) => r[c]))];
        },
        run: async () => {
          sql.push({ text, args });
          return { meta: { changes: Number(d.prepare(text).run(...args).changes) } };
        },
      }),
    }),
    exec: async (s: string) => d.exec(s),
    batch: async () => [],
  };
  return { prisma: new PrismaClient({ adapter: new PrismaD1(d1 as unknown as ConstructorParameters<typeof PrismaD1>[0]) }), sql };
}

/** Plan de SQLite de una consulta ya corrida (una línea por paso). */
export function planDe(d: SqliteDb, q: { text: string; args: unknown[] }): string[] {
  return d.prepare(`EXPLAIN QUERY PLAN ${q.text}`).all(...q.args).map((r) => String(r.detail));
}
