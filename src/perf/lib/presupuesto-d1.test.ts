import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { evaluarPresupuestoD1, reporteD1, totalesPorDiaD1, PRESUPUESTO_D1, type InsightD1 } from "./presupuesto-d1";

const q = (query: string, avgRowsRead: number, numberOfTimesRun: number): InsightD1 => ({ query, avgRowsRead, numberOfTimesRun, totalRowsRead: avgRowsRead * numberOfTimesRun });

describe("REQ-11109: presupuesto de filas leídas de D1 por consulta (reemplaza REQ-11096)", () => {
  it("REQ-11109: presupuestos iniciales: 20,000 filas por ejecución y 3,500,000 al día (70 % del tope gratuito)", () => {
    expect(PRESUPUESTO_D1).toEqual({ filasPorEjecucion: 20_000, filasDelDia: 3_500_000 });
  });

  it("REQ-11109: dentro del presupuesto no hay excedidas", () => {
    const r = evaluarPresupuestoD1([q("SELECT * FROM Tour WHERE id = ?", 1, 5000), q("SELECT count(*) FROM City", 900, 100)]);
    expect(r.ok).toBe(true);
    expect(r.excedidas).toEqual([]);
    expect(r.total).toBe(5000 + 90_000);
  });

  it("REQ-11109: una consulta que escanea de más por ejecución se marca (aunque corra pocas veces)", () => {
    const r = evaluarPresupuestoD1([q("SELECT * FROM Tour ORDER BY rating", 20_001, 3), q("SELECT 1", 0, 10)]);
    expect(r.ok).toBe(false);
    expect(r.excedidas.map((x) => x.query)).toEqual(["SELECT * FROM Tour ORDER BY rating"]);
  });

  it("REQ-11109: el total del día sobre el presupuesto falla aunque cada consulta sea barata", () => {
    const r = evaluarPresupuestoD1([q("SELECT * FROM Tour WHERE cityId = ?", 100, 35_000)]);
    expect(r.total).toBe(3_500_000);
    expect(r.ok).toBe(false);
    expect(r.excedidas).toEqual([]);
  });

  it("REQ-11109: el reporte ordena por filas totales, compacta el SQL y no pasa de 10 filas", () => {
    const muchas = Array.from({ length: 12 }, (_, i) => q(`SELECT   *\n FROM T${i}`, i, 10));
    const md = reporteD1(evaluarPresupuestoD1(muchas));
    const filas = md.split("\n").filter((l) => l.startsWith("| SELECT"));
    expect(filas).toHaveLength(10);
    expect(filas[0]).toContain("SELECT * FROM T11");
    expect(md).toMatch(/Resultado: (VERDE|ROJO)/);
  });

  it("REQ-11109: el workflow corre a diario, solo lee D1 y usa el script real", () => {
    const wf = readFileSync(".github/workflows/presupuesto-d1.yml", "utf8");
    const y = parse(wf) as { on: { schedule: { cron: string }[] }; permissions: Record<string, string> };
    expect(y.on.schedule[0].cron).toMatch(/^\d+ \d+ \* \* \*$/);
    expect(y.permissions).toEqual({ contents: "read" });
    expect(wf).toContain("wrangler d1 insights travel-puzzle --sort-by reads");
    expect(wf).toContain("npx tsx src/scripts/presupuesto-d1.ts");
    expect(wf).not.toMatch(/d1 execute|--command/);
  });
});

describe("REQ-11109: el script arranca en el runner y respeta el semáforo", () => {
  it("REQ-11109: con insights dentro del presupuesto sale 0 e imprime el reporte; sobre el presupuesto sale 1", async () => {
    const { spawnSync } = await import("node:child_process");
    const { writeFileSync, mkdtempSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { tmpdir } = await import("node:os");
    const dir = mkdtempSync(join(tmpdir(), "d1-"));
    const corre = (x: InsightD1[]) => { const f = join(dir, `i${x.length}.json`); writeFileSync(f, JSON.stringify(x));
      return spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "src/scripts/presupuesto-d1.ts", f], { encoding: "utf8" }); };
    const bien = corre([q("SELECT 1", 1, 10)]);
    expect(bien.status).toBe(0);
    expect(bien.stdout).toContain("Resultado: VERDE");
    const mal = corre([q("SELECT * FROM Tour", 50_000, 2), q("SELECT 2", 1, 1)]);
    expect(mal.status).toBe(1);
    expect(mal.stdout).toContain("Resultado: ROJO");
  }, 60_000);
});

// REQ-11454 (20-12-2026): la lista de insights es una estimación de las 20 consultas más pesadas, no el total de D1.
// El veredicto del día usa el total real de `d1AnalyticsAdaptiveGroups` (lo mismo que factura Cloudflare) y el reporte
// muestra la tendencia de los últimos días para confirmar que el verde se sostiene.
describe("REQ-11454: presupuesto de D1 con el total real del día", () => {
  const gql = (dias: [string, number][]) => ({ data: { viewer: { accounts: [{ d1AnalyticsAdaptiveGroups: dias.map(([date, rowsRead]) => ({ sum: { rowsRead }, dimensions: { date } })) }] } } });

  it("REQ-11454: suma por día y ordena del más viejo al más nuevo", () => {
    expect(totalesPorDiaD1(gql([["2026-12-19", 5], ["2026-12-18", 7], ["2026-12-19", 3]]))).toEqual([{ date: "2026-12-18", rowsRead: 7 }, { date: "2026-12-19", rowsRead: 8 }]);
  });
  it("REQ-11454: respuesta con errores o sin datos = sin total real (se usa la lista, como antes)", () => {
    expect(totalesPorDiaD1({ errors: [{ message: "no autorizado" }] })).toEqual([]);
    expect(totalesPorDiaD1(null)).toEqual([]);
  });
  it("REQ-11454: con total real, el veredicto usa el último día completo aunque la lista sume poco", () => {
    const r = evaluarPresupuestoD1([q("SELECT 1", 10, 10)], PRESUPUESTO_D1, [{ date: "2026-12-18", rowsRead: 1_000 }, { date: "2026-12-19", rowsRead: 4_000_000 }]);
    expect(r.ok).toBe(false);
    expect(r.totalReal).toBe(4_000_000);
    const v = evaluarPresupuestoD1([q("SELECT 1", 10, 10)], PRESUPUESTO_D1, [{ date: "2026-12-19", rowsRead: 3_000_000 }]);
    expect(v.ok).toBe(true);
  });
  it("REQ-11454: el reporte da el total real y la tendencia por día", () => {
    const md = reporteD1(evaluarPresupuestoD1([q("SELECT 1", 10, 10)], PRESUPUESTO_D1, [{ date: "2026-12-18", rowsRead: 9_000_000 }, { date: "2026-12-19", rowsRead: 3_000_000 }]));
    expect(md).toContain("total real de D1 (2026-12-19): 3,000,000");
    expect(md).toContain("| 2026-12-18 | 9,000,000 | ROJO |");
    expect(md).toContain("| 2026-12-19 | 3,000,000 | VERDE |");
  });
});

// REQ-11454 (PO, 20-12-2026, tarjeta «Excepción escrita»): los armados programados que leen todo el catálogo (candidatas
// del inicio, árbol de destinos) quedan fuera del límite por ejecución mientras corran pocas veces al día; sí cuentan en el total.
describe("REQ-11454: armados programados del catálogo exentos del límite por ejecución", () => {
  const candidatas = "SELECT id FROM (SELECT t.id, ROW_NUMBER() OVER (PARTITION BY t.providerId ORDER BY t.id) AS rn FROM Tour t) WHERE rn <= ?";
  const destinos = 'SELECT t."id", t."externalId", t."slug", t."cityId", t."countryId", es."title" AS "title", t."providerTitle" FROM "Tour" t';

  it("REQ-11454: candidatas (1 vez al día) y destinos (8) no cuentan como excedidas y el reporte las lista aparte", () => {
    const r = evaluarPresupuestoD1([q(candidatas, 77_254, 1), q(destinos, 38_112, 8)], PRESUPUESTO_D1, [{ date: "2026-12-21", rowsRead: 1_000_000 }]);
    expect(r.excedidas).toEqual([]);
    expect(r.exentas?.map((e) => e.avgRowsRead).sort()).toEqual([38_112, 77_254]);
    expect(r.ok).toBe(true);
    expect(reporteD1(r)).toContain("armados programados del catálogo (excepción del PO, 20-12-2026): 2");
  });
  it("REQ-11454: si un armado corre más de 24 veces al día vuelve a contar como excedida", () => {
    const r = evaluarPresupuestoD1([q(destinos, 38_112, 40)]);
    expect(r.excedidas).toHaveLength(1);
    expect(r.ok).toBe(false);
  });
  it("REQ-11454: cualquier otra consulta pesada sigue excedida", () => {
    expect(evaluarPresupuestoD1([q("SELECT * FROM Tour", 30_000, 1)]).excedidas).toHaveLength(1);
  });
});
