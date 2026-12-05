import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { cronAutorizado } from "./cron-auth";

function routes(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) routes(p, out); else if (n === "route.ts") out.push(p); }
  return out;
}

describe("REQ-11024: Bearer de cron con comparación de tiempo constante", () => {
  it("REQ-11024: acepta solo el secreto exacto", () => {
    const s = "x".repeat(44);
    expect(cronAutorizado(`Bearer ${s}`, s)).toBe(true);
    expect(cronAutorizado(`Bearer ${s}y`, s)).toBe(false);
    expect(cronAutorizado(null, s)).toBe(false);
    expect(cronAutorizado(`Bearer ${s}`, undefined)).toBe(false);
    expect(cronAutorizado("Bearer corto", "corto")).toBe(true);
    expect(cronAutorizado("Bearer ", "")).toBe(false);
  });
  it("REQ-11024: ninguna ruta compara el Bearer con !== ni ===", () => {
    const malas = routes("src/app/api").filter((f) => /authorization['"]\)\s*[!=]==\s*`Bearer/.test(readFileSync(f, "utf8")));
    expect(malas).toEqual([]);
  });
});
