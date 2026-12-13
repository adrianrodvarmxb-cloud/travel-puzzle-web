// Solo para pruebas: la migración 0044 en SQLite en memoria (node:sqlite) con la interfaz DbWaitlist.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import type { DbWaitlist } from "../repo";

type Stmt = { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => { changes: number | bigint } };
type Db = { exec: (s: string) => void; prepare: (s: string) => Stmt };

export function sqliteWaitlist(): DbWaitlist & { raw: Db } {
  const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };
  const raw = new DatabaseSync(":memory:");
  raw.exec(readFileSync("migrations/0044_lista_espera.sql", "utf8"));
  const norm = (v: unknown[]) => v.map((x) => (x === undefined ? null : x));
  return {
    raw,
    all: async <T,>(sql: string, ...v: unknown[]) => raw.prepare(sql).all(...norm(v)) as T[],
    run: async (sql: string, ...v: unknown[]) => Number(raw.prepare(sql).run(...norm(v)).changes),
  };
}
