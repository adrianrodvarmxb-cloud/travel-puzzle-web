import { execFileSync } from "node:child_process";
import type { Historial } from "./run";

/** REQ-1090: historial en D1 (tabla RedPublicacion). Sin base legible, el publicador no publica (falla cerrada). */
export function historialD1(slug: string): Historial {
  const q = (sql: string): Record<string, unknown>[] => {
    let out: string;
    try {
      out = execFileSync("npx", ["wrangler", "d1", "execute", "travel-puzzle", "--remote", "--json", "--command", sql], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) {
      const err = e as { stderr?: string; stdout?: string };
      throw new Error(`wrangler d1: ${(err.stderr || err.stdout || "").trim().slice(0, 1500)}`);
    }
    const r = JSON.parse(out) as { results?: Record<string, unknown>[] }[];
    return r[0]?.results ?? [];
  };
  const esc = (v: string) => v.replace(/'/g, "''");
  return {
    async yaPublicadoEnRed(red) { return Number(q(`SELECT COUNT(*) AS n FROM "RedPublicacion" WHERE "slug" = '${esc(slug)}' AND "red" = '${red}'`)[0]?.n ?? 0) > 0; },
    async registrar(red) { q(`INSERT OR IGNORE INTO "RedPublicacion" ("slug","red","publicadoEn") VALUES ('${esc(slug)}','${red}',datetime('now'))`); },
  };
}
