// REQ-307: candado entre importaciones que escriben y publicaciones.
// npx vitest run src/ops/importar-viajes-workflow.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const leer = (f: string) => readFileSync(`.github/workflows/${f}`, "utf8");

describe("REQ-307: una importación que escribe nunca corre a la par de una publicación", () => {
  const imp = leer("importar-viajes.yml");
  const deploy = leer("deploy-cloudflare.yml");
  it("REQ-307: la importación se detiene antes de escribir si hay una publicación en curso o en fila", () => {
    const guarda = imp.indexOf("Sin publicación en curso (REQ-307)");
    expect(guarda).toBeGreaterThan(0);
    for (const paso of ["Copia exacta a R2 privado", "Subir fotos a R2", "Escribir viajes en D1"]) expect(guarda).toBeLessThan(imp.indexOf(paso));
  });
  it("REQ-307: la publicación espera a las importaciones que escriben antes de migrar", () => {
    expect(imp).toContain("(escribe)");
    const espera = deploy.indexOf("Esperar importaciones que escriben (REQ-307)");
    expect(espera).toBeGreaterThan(0);
    expect(espera).toBeLessThan(deploy.indexOf("Punto de regreso de D1"));
    expect(deploy).toMatch(/actions: read/);
  });
});
