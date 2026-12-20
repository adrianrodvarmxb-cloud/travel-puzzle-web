/**
 * REQ-11109: lee la salida JSON de `wrangler d1 insights` y aplica el presupuesto de filas leídas. Solo I/O.
 *   npx tsx src/scripts/presupuesto-d1.ts <insights.json> [totales.json]
 * REQ-11454: `totales.json` es la respuesta del GraphQL `d1AnalyticsAdaptiveGroups` (total real por día); si falta o
 * trae errores, el veredicto usa la suma de las consultas listadas, como antes.
 * Imprime el reporte en Markdown (el workflow lo pasa al resumen del run) y sale 1 si está en ROJO.
 */
import { readFileSync } from "node:fs";
import { existsSync, readFileSync as leer } from "node:fs";
import { evaluarPresupuestoD1, reporteD1, totalesPorDiaD1, type InsightD1 } from "../perf/lib/presupuesto-d1";

const file = process.argv[2];
if (!file) { console.error("Uso: npx tsx src/scripts/presupuesto-d1.ts <insights.json>"); process.exit(2); }
const totales = process.argv[3];
let dias: ReturnType<typeof totalesPorDiaD1> = [];
try { if (totales && existsSync(totales)) dias = totalesPorDiaD1(JSON.parse(leer(totales, "utf8"))); } catch { dias = []; } // REQ-11454
const e = evaluarPresupuestoD1(JSON.parse(readFileSync(file, "utf8")) as InsightD1[], undefined, dias);
console.log(reporteD1(e, 25));
process.exitCode = e.ok ? 0 : 1;
