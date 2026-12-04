import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// REQ-10956 (INC-030): durante el deploy se abre un registro en vivo del Worker (`wrangler tail`) antes de calentar la
// versión subida y se cierra tras el humo de producción; su resumen (5xx, excepciones y avisos [cache]) va al resumen
// del job y el archivo entero al artefacto de evidencia. Nunca decide el deploy.
const wf = readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8");
const at = (name: string) => wf.indexOf(`- name: ${name}`);

describe("REQ-10956: registro en vivo del Worker en el deploy", () => {
  it("REQ-10956: se abre antes de calentar la versión subida y después de subirla", () => {
    const abrir = at("Registro en vivo del Worker (INC-030)");
    expect(abrir).toBeGreaterThan(at("Subir versión (sin tráfico)"));
    expect(abrir).toBeLessThan(at("Calentar la versión subida (INC-029)"));
    const step = wf.slice(abrir, at("Calentar la versión subida (INC-029)"));
    expect(step).toMatch(/wrangler tail travel-puzzle-web --format json/);
    expect(step).toMatch(/continue-on-error: true/);
    expect(step).toMatch(/smoke-evidencia\/worker-tail\.jsonl/);
  });
  it("REQ-10956: se cierra siempre, después del humo de producción y antes de subir la evidencia, con el resumen puro", () => {
    const cerrar = at("Cerrar el registro del Worker (INC-030)");
    expect(cerrar).toBeGreaterThan(at("Regresar a la versión anterior si falló"));
    expect(cerrar).toBeLessThan(at("Evidencia de la prueba de humo"));
    const step = wf.slice(cerrar, at("Evidencia de la prueba de humo"));
    expect(step).toMatch(/if: always\(\)/);
    expect(step).toMatch(/continue-on-error: true/);
    expect(step).toMatch(/npx tsx src\/scripts\/worker-tail-resumen\.ts smoke-evidencia\/worker-tail\.jsonl/);
    expect(step).toMatch(/GITHUB_STEP_SUMMARY/);
  });
  it("REQ-10956: el registro crudo (con IP y cabeceras de visitantes) nunca viaja al artefacto del repo público: solo el resumen", () => {
    const step = wf.slice(at("Cerrar el registro del Worker (INC-030)"), at("Evidencia de la prueba de humo"));
    expect(step).toMatch(/worker-tail-resumen\.ts smoke-evidencia\/worker-tail\.jsonl[^\n]*smoke-evidencia\/worker-tail-resumen\.txt/);
    expect(step).toMatch(/rm -f smoke-evidencia\/worker-tail\.jsonl smoke-evidencia\/worker-tail\.err/);
    expect(step.indexOf("rm -f smoke-evidencia/worker-tail.jsonl")).toBeGreaterThan(step.indexOf("worker-tail-resumen.ts"));
  });
});
