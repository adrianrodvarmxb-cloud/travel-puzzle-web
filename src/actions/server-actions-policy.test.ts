import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// REQ-11001: todo export de un archivo 'use server' es un endpoint POST público. Ninguno puede escribir
// el catálogo ni correr syncs sin revisar el rol ADMIN en el servidor.
function serverActionFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== "node_modules") serverActionFiles(p, out); continue; }
    if (!/\.(ts|tsx)$/.test(name) || /\.test\./.test(name)) continue;
    const src = readFileSync(p, "utf8");
    if (/^\s*['"]use server['"]/.test(src)) out.push(p);
  }
  return out;
}

const RIESGOSOS = /^(sync|import|delete|remove|purge|apply|publish|update|create|write)/i;

describe("REQ-11001: acciones de servidor sin escrituras públicas", () => {
  it("REQ-11001: ningún archivo 'use server' exporta una función de escritura sin requireAdmin", () => {
    const malas: string[] = [];
    for (const f of serverActionFiles("src")) {
      const src = readFileSync(f, "utf8");
      const nombres = [...src.matchAll(/export\s+async\s+function\s+(\w+)/g)].map((m) => m[1]);
      for (const n of nombres) if (RIESGOSOS.test(n) && !/requireAdmin\(/.test(src)) malas.push(`${f}: ${n}`);
    }
    expect(malas).toEqual([]);
  });

  it("REQ-11001: src/actions/tours.ts ya no expone syncTours", async () => {
    const mod = await import("./tours");
    expect("syncTours" in mod).toBe(false);
  }, 30_000); // importar el módulo arrastra Prisma y la caché: bajo la suite completa pasa de 5 s
});
