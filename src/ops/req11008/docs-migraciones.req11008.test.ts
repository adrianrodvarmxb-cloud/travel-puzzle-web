/**
 * REQ-11008 (lote 00): requisitos CUMPLIDO cuyo entregable ES un archivo del repo (migración o documento de docs/).
 * Se comprueba el contenido que pide su criterio Dado/Cuando/Entonces.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { wranglerVars } from "@/site/lib/pages";

const read = (f: string) => readFileSync(f, "utf8");
const vars = wranglerVars(read("wrangler.jsonc"));

describe("REQ-11008 lote 00: migraciones y documentos", () => {
  // REQ-033
  it("REQ-033: la migración 0010 solo agrega los índices compuestos de isActive y el de ReviewCache.fetchedAt", () => {
    const sql = read("migrations/0010_indices_rendimiento.sql");
    for (const col of ["reviewsNumber", "countryId", "cityId", "rating"]) {
      expect(sql).toMatch(new RegExp(`CREATE INDEX IF NOT EXISTS "Tour_isActive_${col}_idx" ON "Tour"\\("isActive", "${col}"\\)`));
    }
    expect(sql).toMatch(/CREATE INDEX IF NOT EXISTS "ReviewCache_fetchedAt_idx" ON "ReviewCache"\("fetchedAt"\)/);
    const stmts = sql.split("\n").filter((l) => l.trim() && !l.trim().startsWith("--"));
    expect(stmts.every((l) => /^CREATE INDEX IF NOT EXISTS /.test(l))).toBe(true);
  });

  // REQ-069
  it("REQ-069: docs/diccionario-datos.md define los 6 campos con definición, formato, si cambia y dueño", () => {
    const doc = read("docs/diccionario-datos.md");
    expect(doc).toMatch(/\| Campo \| Definición \| Formato \| ¿Cambia\? \| Dueño \|/);
    for (const campo of ["provider_id", "external_id", "tour_uid", "slug", "city_code", "status"]) {
      const fila = doc.split("\n").find((l) => l.startsWith(`| \`${campo}\``));
      expect(fila, campo).toBeDefined();
      const celdas = fila!.split("|").slice(1, -1).map((c) => c.trim());
      expect(celdas).toHaveLength(5);
      expect(celdas.every((c) => c.length > 0), campo).toBe(true);
    }
  });

  // REQ-070
  it("REQ-070: docs/freetour/autorizaciones.md registra fecha, remitente, extracto y bandera; toda bandera FREETOUR_*_ENABLED encendida tiene su autorización", () => {
    const doc = read("docs/freetour/autorizaciones.md");
    expect(doc).toMatch(/\| Fecha \| Quién \(correo\) \| Pregunta o tema \| Respuesta literal \(extracto\) \| Qué habilita \| Bandera o REQ \|/);
    const filas = doc.split("\n").filter((l) => /^\| \d{4}-\d{2}-\d{2} \|/.test(l));
    expect(filas.length).toBeGreaterThanOrEqual(3);
    for (const f of filas) expect(f.split("|").slice(1, -1).map((c) => c.trim())).toHaveLength(6);
    const encendidas = Object.entries(vars).filter(([k, v]) => /^FREETOUR_.*_ENABLED$/.test(k) && v === "true").map(([k]) => k);
    for (const flag of encendidas) expect(doc, flag).toContain(flag);
  });

  // REQ-370
  it("REQ-370: el plan de búsqueda semántica la deja como respaldo tras SEARCH_SEMANTIC_ENABLED=\"false\", sin código ni bandera encendida", () => {
    const doc = read("docs/plan-busqueda-semantica.md");
    expect(doc).toContain('SEARCH_SEMANTIC_ENABLED="false"');
    expect(doc).toMatch(/bge-m3/);
    expect(doc).toMatch(/Vectorize/);
    expect(doc).toMatch(/Paso 0/);
    expect(doc).toMatch(/NO VERIFICADO/);
    expect(doc).toMatch(/## Candados del PO/);
    expect(doc).toMatch(/FREETOUR/);
    expect(doc).toMatch(/REQ-371/);
    expect(doc).toMatch(/REQ-372/);
    expect(doc).toMatch(/dentro del destino ya filtrado/);
    expect(vars.SEARCH_SEMANTIC_ENABLED).not.toBe("true");
  });

  // REQ-222
  it("REQ-222: docs/runbooks/rollback.md trae el rollback de Cloudflare, el revert por PR en GitHub y dónde ver client-error", () => {
    const doc = read("docs/runbooks/rollback.md");
    expect(doc).toMatch(/Deployments/);
    expect(doc).toMatch(/Rollback/);
    expect(doc).toMatch(/Revert/);
    expect(doc).toMatch(/client-error/);
    expect(doc).toMatch(/Nunca `git push --force`/);
  });
});
