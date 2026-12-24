import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

type Step = { name?: string; id?: string; if?: string; run?: string; uses?: string; env?: Record<string, string>; with?: Record<string, unknown>; "continue-on-error"?: boolean };
const load = (f: string, job: string) => (parse(readFileSync(f, "utf8")) as { jobs: Record<string, { steps: Step[] }> }).jobs[job].steps;
const deploy = load(".github/workflows/deploy-cloudflare.yml", "deploy");
const pr = load(".github/workflows/prueba-humo.yml", "smoke");
const paso = (steps: Step[], nombre: string) => {
  const s = steps.find((x) => x.name === nombre);
  if (!s) throw new Error(`falta el paso «${nombre}»`);
  return s;
};

describe("REQ-500 (INC-007): la evidencia de la prueba de humo queda como artefacto del job", () => {
  it("REQ-500: en el deploy, cada prueba de humo guarda su evidencia en su propia carpeta", () => {
    expect(paso(deploy, "Prueba de humo (antes de publicar)").env?.SMOKE_EVIDENCE_DIR).toBe("smoke-evidencia/antes-de-publicar");
    expect(paso(deploy, "Prueba de humo (producción)").env?.SMOKE_EVIDENCE_DIR).toBe("smoke-evidencia/produccion");
  });

  it("REQ-500: el deploy sube la evidencia siempre (también si falló o se regresó), al final del job", () => {
    const s = paso(deploy, "Evidencia de la prueba de humo");
    expect(s.uses).toMatch(/^actions\/upload-artifact@[0-9a-f]{40}$/); // REQ-11278: fijada a SHA
    expect(s.if).toMatch(/always\(\)/);
    expect(s.with).toMatchObject({ path: "smoke-evidencia/", "if-no-files-found": "ignore" });
    expect(deploy.indexOf(s)).toBe(deploy.length - 1);
  });

  it("REQ-500: el PR también sube su evidencia siempre", () => {
    expect(paso(pr, "Prueba de humo").env?.SMOKE_EVIDENCE_DIR).toBe("smoke-evidencia/pr");
    const s = paso(pr, "Evidencia de la prueba de humo");
    expect(s.uses).toMatch(/^actions\/upload-artifact@[0-9a-f]{40}$/); // REQ-11278: fijada a SHA
    expect(s.if).toMatch(/always\(\)/);
    expect(s.with).toMatchObject({ path: "smoke-evidencia/", "if-no-files-found": "ignore" });
  });

  it("REQ-500: la prueba de humo sigue bloqueando: ningún paso de humo antes de publicar se vuelve opcional", () => {
    expect(paso(deploy, "Prueba de humo (antes de publicar)")["continue-on-error"]).toBeUndefined();
    expect(paso(pr, "Prueba de humo")["continue-on-error"]).toBeUndefined();
    // En producción ya era continue-on-error para que corra el regreso; el regreso sigue terminando en rojo.
    expect(paso(deploy, "Regresar a la versión anterior si falló").run).toMatch(/exit 1/);
  });
});

describe("REQ-10943 (INC-029, opción A del PO, 26-11-2026): el humo del PR calienta «/» y «/en» del preview antes del contrato de idioma", () => {
  it("REQ-10943: el paso va después de subir el preview y antes de la prueba de humo, no decide el resultado y pide «/» y «/en» como bot", () => {
    const subir = pr.findIndex((s) => s.name === "Levantar el sitio (sin subir versión)");
    const calentar = pr.findIndex((s) => s.name === "Calentar el preview (INC-029)");
    const humo = pr.findIndex((s) => s.name === "Prueba de humo");
    expect(subir).toBeGreaterThan(-1);
    expect(calentar).toBeGreaterThan(subir);
    expect(humo).toBeGreaterThan(calentar);
    expect(pr[calentar]["continue-on-error"]).toBe(true);
    expect(pr[calentar].run).toMatch(/for p in \/ \/en; do/);
    expect(pr[calentar].run).toMatch(/bingbot/);
    expect(pr[calentar].run).toMatch(/steps\.version\.outputs\.url/);
  });
});

describe("REQ-10947 (INC-029 en el deploy, 27-11-2026): el deploy calienta «/» y «/en» de la versión subida antes del humo que decide publicar", () => {
  it("REQ-10947: el paso va después de subir la versión y antes de «Prueba de humo (antes de publicar)», no decide el resultado y pide «/» y «/en» como bot", () => {
    const subir = deploy.findIndex((s) => s.name === "Subir versión (sin tráfico)");
    const calentar = deploy.findIndex((s) => s.name === "Calentar la versión subida (INC-029)");
    const humo = deploy.findIndex((s) => s.name === "Prueba de humo (antes de publicar)");
    expect(subir).toBeGreaterThan(-1);
    expect(calentar).toBeGreaterThan(subir);
    expect(humo).toBeGreaterThan(calentar);
    expect(deploy[calentar]["continue-on-error"]).toBe(true);
    expect(deploy[calentar].run).toMatch(/for p in \/ \/en; do/);
    expect(deploy[calentar].run).toMatch(/bingbot/);
    expect(deploy[calentar].run).toMatch(/steps\.version\.outputs\.url/);
  });

  it("REQ-10947: el humo antes de publicar sigue bloqueando (REQ-1579: un 503 real sigue contando)", () => {
    expect(paso(deploy, "Prueba de humo (antes de publicar)")["continue-on-error"]).toBeUndefined();
  });
});
