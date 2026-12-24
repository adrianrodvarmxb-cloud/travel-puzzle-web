// REQ-12345 (INC-044, 24 dic): el humo de los PR corre de uno en uno y ya no espera a main con tope de 20 min.
// Reemplaza a REQ-226 y REQ-11672: desde REQ-12236 el PR no sube versiones, y el tope soltaba varios humos a la vez.
// npx vitest run src/ops/subidas-workflow.test.ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const texto = readFileSync(".github/workflows/prueba-humo.yml", "utf8");
const pr = parse(texto);
const deploy = parse(readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8"));

describe("REQ-12345: humo de PR de uno en uno", () => {
  it("REQ-12345: todos los PR comparten un grupo, en fila y sin cancelarse entre sí", () => {
    expect(pr.jobs.smoke.concurrency).toEqual({ group: "smoke-en-fila", queue: "max", "cancel-in-progress": false });
  });
  it("REQ-12345: un push nuevo del mismo PR sigue cancelando su corrida anterior", () => {
    expect(pr.concurrency).toEqual({ group: "smoke-${{ github.head_ref }}", "cancel-in-progress": true });
  });
  it("REQ-12345: ya no hay espera a la publicación de main", () => {
    expect(texto).not.toMatch(/Esperar a que main termine de publicar|deploy-cloudflare\.yml\/runs/);
  });
  it("REQ-12345: el PR no sube versiones y la publicación de main queda en su propio grupo", () => {
    expect(texto).not.toMatch(/wrangler (versions upload|versions deploy|deploy)\b|opennextjs-cloudflare (upload|deploy)\b/);
    expect(deploy.concurrency).toEqual({ group: "deploy-cloudflare", "cancel-in-progress": false });
  });
});
