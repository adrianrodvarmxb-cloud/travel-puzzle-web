// REQ-11008 (lote 03): pruebas de folios CUMPLIDO que no tenían prueba que los citara.
// npx vitest run src/ops/req11008/gates-ops.req11008-l03.test.ts
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { parse } from "yaml";

type Step = { name?: string; run?: string; "continue-on-error"?: boolean | string };
type Job = { if?: string; steps?: Step[] };
type Workflow = { on: Record<string, unknown>; jobs: Record<string, Job> };
const wf = (ruta: string) => parse(readFileSync(ruta, "utf8")) as Workflow;

// REQ-3532
describe("REQ-3532: la evidencia visual de cada PR es la prueba de humo con navegador real", () => {
  it("REQ-3532: prueba-humo.yml corre en cada pull_request a main y ejecuta smoke.ts contra la versión subida, sin continue-on-error", () => {
    const w = wf(".github/workflows/prueba-humo.yml");
    const pr = w.on.pull_request as { branches?: string[] };
    expect(pr).toBeTruthy();
    expect(pr.branches).toContain("main");
    const steps = w.jobs.smoke.steps ?? [];
    const humo = steps.find((s) => /npx tsx src\/scripts\/smoke\.ts\s+"\$\{\{\s*steps\.version\.outputs\.url\s*\}\}"/.test(s.run ?? ""));
    expect(humo).toBeDefined();
    expect(humo!["continue-on-error"]).toBeFalsy();
    // Antes del humo corre la instalación de Chromium (navegador real de Playwright).
    const iChromium = steps.findIndex((s) => /playwright install .*chromium/.test(s.run ?? ""));
    expect(iChromium).toBeGreaterThan(-1);
    expect(iChromium).toBeLessThan(steps.indexOf(humo!));
  });
});

// REQ-10675
describe("REQ-10675: G-D3, el sync diario de Tangol se enciende sin esperar respuesta de Tangol", () => {
  it("REQ-10675: tangol-sync.yml tiene un cron diario y el job `diario` corre con schedule cuando TANGOL_SYNC_DIARIO_ENABLED es 'true'", () => {
    const w = wf(".github/workflows/tangol-sync.yml");
    const crons = (w.on.schedule as { cron: string }[]).map((c) => c.cron);
    expect(crons.length).toBeGreaterThan(0);
    // Diario: día del mes, mes y día de la semana en «*».
    expect(crons.some((c) => /^\d{1,2} \d{1,2} \* \* \*$/.test(c))).toBe(true);
    const diario = w.jobs.diario;
    expect(diario).toBeDefined();
    expect(diario.if).toMatch(/github\.event_name == 'schedule' && vars\.TANGOL_SYNC_DIARIO_ENABLED == 'true'/);
    expect((diario.steps ?? []).some((s) => /npx tsx src\/scripts\/tangol-sync-diario\.ts/.test(s.run ?? ""))).toBe(true);
  });
});

// REQ-10663
describe("REQ-10663: INC-024 abierto con su evidencia y sin reintentar el deploy", () => {
  it("REQ-10663: docs/incidentes/INC-024.md cita el run 43681018472, el regreso a 9014b61a y que no se reintentó", () => {
    const ruta = "docs/incidentes/INC-024.md";
    expect(existsSync(ruta)).toBe(true);
    const md = readFileSync(ruta, "utf8");
    expect(md).toContain("43681018472");
    expect(md).toContain("47b13d69");
    expect(md).toContain("9014b61a");
    expect(md).toContain("/destinos/ar/bariloche/tour-a-pie-sobre-la-huella-alemana-en-bariloche");
    expect(md).toMatch(/No se reintentó el deploy/);
  });
});
