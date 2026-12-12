import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
// Next arma el árbol de rutas con esta misma función al atender cada petición: si falla, el Worker responde 500 en todo el sitio.
import { getSortedRoutes } from "next/dist/shared/lib/router/utils/sorted-routes";

const APP = join(process.cwd(), "src", "app");
const ARCHIVO_DE_RUTA = /^(page|route)\.(tsx?|jsx?|mdx?)$/;

/** Las rutas de `src/app` (page y route) como las ve el router: sin grupos `( )`, ranuras `@` ni privadas `_`. */
function rutas(dir = APP): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!e.name.startsWith("_") && e.name !== "node_modules") out.push(...rutas(p)); continue; }
    if (!ARCHIVO_DE_RUTA.test(e.name)) continue;
    const segs = relative(APP, dir).split(sep).filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith("@"));
    out.push("/" + segs.join("/"));
  }
  return out;
}

describe("REQ-11296: árbol de rutas de Next sin segmentos dinámicos en conflicto", () => {
  it("REQ-11296: dos carpetas dinámicas hermanas usan el mismo nombre ([id] y [slug] en el mismo nivel tumbó el preview del PR #1159 con 500 en todas las rutas)", () => {
    const lista = [...new Set(rutas())];
    expect(lista.length).toBeGreaterThan(10);
    expect(() => getSortedRoutes(lista)).not.toThrow();
  });
  it("REQ-11296: la comprobación sí detecta el conflicto (caso del PR #1159)", () => {
    expect(() => getSortedRoutes(["/api/admin/proveedores/[id]/recordatorio", "/api/admin/proveedores/[slug]/expediente"])).toThrow(/different slug names/);
  });
});
