import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const leer = (p: string) => readFileSync(p, "utf8");

// REQ-11104: publicación diaria con reintentos y vigía.
describe("publicación diaria resistente", () => {
  it("REQ-11104: el blog y las guías reintentan el humo del preview 3 veces antes de fallar", () => {
    for (const f of [".github/workflows/blog-diario.yml", ".github/workflows/guias-ciudad.yml"]) {
      const y = leer(f);
      expect(y).toContain("REQ-11104");
      expect(y).toMatch(/for i in 1 2 3; do\s+npx tsx src\/scripts\/smoke\.ts "\$PREVIEW"/);
      expect(y).toContain('[ "$ok" = 1 ] || exit 1');
    }
  });

  it("REQ-11104: las guías vuelven a despachar el deploy una vez si falla o no arranca", () => {
    const y = leer(".github/workflows/guias-ciudad.yml");
    expect(y).toContain("for intento in 1 2; do");
    expect(y).toContain("intento $intento/2");
  });

  it("REQ-11104: el vigía corre cada noche, solo lee main y escribe issues", () => {
    const y = leer(".github/workflows/publicacion-vigia.yml");
    expect(y).toContain("cron:");
    expect(y).toContain("contents: read");
    expect(y).toContain("issues: write");
    expect(y).toContain("src/blog/content/diario.json");
    expect(y).toContain("src/destinations/content/guias.json");
    expect(y).toContain("vigia-publicacion");
    expect(y).not.toMatch(/pull-requests: write|contents: write|merge/);
  });

  it("REQ-11104: el prompt del agente coincide con el validador (autor, categoría, fichas, cifras en el título)", () => {
    const m = leer("docs/blog/agente-diario.md");
    expect(m).toContain('`"claudia"` / `"viajes"` / `"agente-diario"`');
    expect(m).toContain("«enlace que no resuelve»");
    expect(m).toContain("«dos días», no «2 días»");
  });
});
