// REQ-226 (PO, 6 nov 2026; gate A): la revisión de un PR no sube su versión mientras main está publicando.
// Causa (6 nov, 15e7cfd): un PR subió una versión al mismo Worker durante la publicación de main; Cloudflare no deja
// cambiar secretos si la última versión no es la publicada, falló "Secretos del Worker" y no corrió la prueba de producción.
// No se usa un grupo de concurrency compartido porque GitHub cancelaría una publicación pendiente al llegar un PR.
// npx vitest run src/ops/subidas-workflow.test.ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const pr = readFileSync(".github/workflows/prueba-humo.yml", "utf8");
const deploy = readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8");

describe("REQ-226: los PR no suben versiones mientras main publica", () => {
  it("REQ-226: antes de subir, el PR espera a que no haya «Publicar en Cloudflare» en curso", () => {
    const espera = pr.indexOf("name: Esperar a que main termine de publicar");
    const subir = pr.indexOf("name: Levantar el sitio (sin subir versión)");
    expect(espera).toBeGreaterThan(0);
    expect(espera).toBeLessThan(subir);
    const paso = pr.slice(espera, subir);
    expect(paso).toMatch(/deploy-cloudflare\.yml\/runs\?status=\$st/);
    expect(paso).toMatch(/for st in \$estados; do/);
    expect(paso).toMatch(/estados="in_progress queued"/); // runners de GitHub: en curso y en fila
    expect(paso).toMatch(/for i in \$\(seq 1 \d+\)/); // tiene tope: no espera para siempre
  });
  // REQ-11672: con varias instancias del runner propio, un PR y el deploy sí pueden correr a la vez; la espera corre
  // también ahí, pero solo por publicaciones en curso (una en fila espera un hueco que el PR ocuparía: se trabarían).
  it("REQ-11672: en el runner propio la espera también corre y solo cuenta publicaciones en curso", () => {
    const espera = pr.indexOf("name: Esperar a que main termine de publicar");
    const paso = pr.slice(espera, pr.indexOf("name: Levantar el sitio (sin subir versión)"));
    expect(paso).not.toMatch(/runner\.environment == 'github-hosted'/);
    expect(paso).toMatch(/\[ "\$RUNNER_ENVIRONMENT" = "self-hosted" \] && estados="in_progress"/);
  });
  it("REQ-226: el PR solo pide permiso de lectura de Actions para consultar", () => {
    expect(pr).toMatch(/\npermissions:\n(?: {2}\w+: \w+\n)* {2}actions: read\n/);
  });
  it("REQ-226: la publicación de main sigue en su propio grupo y nunca se cancela", () => {
    expect(deploy).toMatch(/concurrency:\n {2}group: deploy-cloudflare\n {2}cancel-in-progress: false/);
    expect(pr).not.toMatch(/group: deploy-cloudflare/);
  });
});

describe("REQ-12345: humo de PR de uno en uno (INC-044)", () => {
  it("REQ-12345: todos los PR comparten un grupo, en fila y sin cancelarse entre sí", () => {
    expect(parse(pr).jobs.smoke.concurrency).toEqual({ group: "smoke-en-fila", queue: "max", "cancel-in-progress": false });
  });
  it("REQ-12345: un push nuevo del mismo PR sigue cancelando su corrida anterior", () => {
    expect(parse(pr).concurrency).toEqual({ group: "smoke-${{ github.head_ref }}", "cancel-in-progress": true });
  });
});
