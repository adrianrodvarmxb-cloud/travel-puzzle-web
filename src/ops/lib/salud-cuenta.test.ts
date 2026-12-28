import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { evaluarSaludCuenta, causasNuevas, tituloAlerta, UMBRAL_LECTURAS_D1 } from "./salud-cuenta";

const sano = { r2: { ok: true }, d1: { ok: true }, lecturasD1Hoy: 1_000_000, sitio: { status: 200 } };

describe("REQ-11095: alerta de plan, R2 y D1 de la cuenta de Cloudflare", () => {
  it("REQ-11095: cuenta sana no da causas", () => {
    expect(evaluarSaludCuenta(sano)).toEqual([]);
  });

  it("REQ-11095: R2 desactivado (10042) es causa «r2» con el código como evidencia", () => {
    const c = evaluarSaludCuenta({ ...sano, r2: { ok: false, status: 403, codigo: 10042 } });
    expect(c.map((x) => x.causa)).toEqual(["r2"]);
    expect(c[0].evidencia).toContain("10042");
  });

  it("REQ-11095: D1 topado (7500) es causa «d1-tope»", () => {
    const c = evaluarSaludCuenta({ ...sano, d1: { ok: false, status: 429, codigo: 7500 } });
    expect(c.map((x) => x.causa)).toEqual(["d1-tope"]);
  });

  it("REQ-12420: lecturas de D1 del día en o sobre 10,000,000 avisan; debajo no (mismo valor que el presupuesto diario)", () => {
    expect(UMBRAL_LECTURAS_D1).toBe(10_000_000);
    expect(evaluarSaludCuenta({ ...sano, lecturasD1Hoy: 9_999_999 })).toEqual([]);
    const c = evaluarSaludCuenta({ ...sano, lecturasD1Hoy: 10_000_000 });
    expect(c.map((x) => x.causa)).toEqual(["d1-lecturas"]);
    expect(c[0].evidencia).toContain("10,000,000");
  });

  it("REQ-11095: lecturas desconocidas (la API de analítica falló) no inventan alerta", () => {
    expect(evaluarSaludCuenta({ ...sano, lecturasD1Hoy: null })).toEqual([]);
  });

  it("REQ-11095: sitio con 5xx (p. ej. 1102 exceededCpu) es causa «sitio»; 200 y 4xx no", () => {
    expect(evaluarSaludCuenta({ ...sano, sitio: { status: 503 } }).map((x) => x.causa)).toEqual(["sitio"]);
    expect(evaluarSaludCuenta({ ...sano, sitio: { status: 404 } })).toEqual([]);
    expect(evaluarSaludCuenta({ ...sano, sitio: { status: 0 } }).map((x) => x.causa)).toEqual(["sitio"]);
  });

  it("REQ-11095: varias causas a la vez (caída por plan gratuito como INC-033)", () => {
    const c = evaluarSaludCuenta({ r2: { ok: false, status: 403, codigo: 10042 }, d1: { ok: false, status: 429, codigo: 7500 }, lecturasD1Hoy: 10_000_000, sitio: { status: 503 } });
    expect(c.map((x) => x.causa)).toEqual(["r2", "d1-tope", "d1-lecturas", "sitio"]);
  });

  it("REQ-11095: un solo aviso por causa y día (los títulos de alertas abiertas de hoy cuentan como ya avisadas)", () => {
    const causas = evaluarSaludCuenta({ ...sano, r2: { ok: false, status: 403, codigo: 10042 }, sitio: { status: 503 } });
    const yaAvisadas = [tituloAlerta("2026-12-05", "r2")];
    expect(causasNuevas(causas, yaAvisadas, "2026-12-05").map((x) => x.causa)).toEqual(["sitio"]);
    expect(causasNuevas(causas, yaAvisadas, "2026-12-06").map((x) => x.causa)).toEqual(["r2", "sitio"]);
  });

  it("REQ-11095: el título es estable y fechado", () => {
    expect(tituloAlerta("2026-12-05", "r2")).toBe("Alerta de cuenta Cloudflare: r2 (2026-12-05)");
  });
});

describe("REQ-11095: workflow horario de salud de la cuenta", () => {
  const wf = readFileSync(".github/workflows/salud-cuenta.yml", "utf8");
  it("REQ-11095: corre cada hora, solo lee el repo y abre issues", () => {
    const y = parse(wf) as { on: { schedule: { cron: string }[] }; permissions: Record<string, string> };
    expect(y.on.schedule[0].cron).toMatch(/^\d+ \* \* \* \*$/);
    expect(y.permissions).toEqual({ contents: "read", issues: "write" });
  });
  it("REQ-11095: corre el script real y no escribe teléfonos en el repo (REQ-11019)", () => {
    expect(wf).toContain("npx tsx src/scripts/salud-cuenta.ts");
    expect(wf).toContain("secrets.AVISO_PO_WHATSAPP");
    expect(wf).not.toMatch(/\b52\d{10}\b/);
  });
});

describe("REQ-11095: el script del chequeo arranca en el runner (tsx compila a CJS)", () => {
  it("REQ-11095: sin variables de Cloudflare sale con código 2 antes de tocar ninguna API", async () => {
    const { spawnSync } = await import("node:child_process");
    const env = { ...process.env, CLOUDFLARE_API_TOKEN: "", CLOUDFLARE_ACCOUNT_ID: "", D1_DATABASE_ID: "" };
    const r = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "src/scripts/salud-cuenta.ts"], { env, encoding: "utf8" });
    expect(r.stderr).not.toMatch(/Top-level await/);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("Faltan");
  }, 60_000);
});

describe("REQ-11121: alerta al 50 % de lo incluido de KV (gate C del plan de KV)", () => {
  const sano = { r2: { ok: true }, d1: { ok: true }, lecturasD1Hoy: 1, sitio: { status: 200 } };
  it("REQ-11121: lecturas o escrituras del mes en o sobre el 50 % de lo incluido avisan; debajo no", () => {
    expect(evaluarSaludCuenta({ ...sano, kvMes: { lecturas: 4_999_999, escrituras: 499_999 } })).toEqual([]);
    const l = evaluarSaludCuenta({ ...sano, kvMes: { lecturas: 5_000_000, escrituras: 0 } });
    expect(l.map((a) => a.causa)).toEqual(["kv-uso"]);
    expect(l[0].evidencia).toMatch(/5,000,000.*10,000,000/);
    expect(evaluarSaludCuenta({ ...sano, kvMes: { lecturas: 0, escrituras: 500_000 } }).map((a) => a.causa)).toEqual(["kv-uso"]);
  });
  it("REQ-11121: uso desconocido (la analítica falló) no inventa alerta", () => {
    expect(evaluarSaludCuenta({ ...sano, kvMes: null })).toEqual([]);
  });
});

describe("REQ-11236: la búsqueda de Mila entra a la salud horaria", () => {
  it("REQ-11236: un problema de la búsqueda de Mila es la causa «agente»", async () => {
    const { evaluarSaludCuenta } = await import("./salud-cuenta");
    const base = { r2: { ok: true }, d1: { ok: true }, lecturasD1Hoy: 0, sitio: { status: 200 } };
    expect(evaluarSaludCuenta({ ...base, agente: null })).toEqual([]);
    expect(evaluarSaludCuenta({ ...base, agente: "la búsqueda de Mila tarda 3000 ms" })).toEqual([{ causa: "agente", evidencia: "la búsqueda de Mila tarda 3000 ms" }]);
  });
});
