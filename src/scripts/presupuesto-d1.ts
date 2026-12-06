/**
 * REQ-11109: lee la salida JSON de `wrangler d1 insights` y aplica el presupuesto de filas leídas. Solo I/O.
 *   npx tsx src/scripts/presupuesto-d1.ts <insights.json>
 * Imprime el reporte en Markdown (el workflow lo pasa al resumen del run) y sale 1 si está en ROJO.
 */
import { readFileSync } from "node:fs";
import { evaluarPresupuestoD1, reporteD1, type InsightD1 } from "../perf/lib/presupuesto-d1";

const file = process.argv[2];
if (!file) { console.error("Uso: npx tsx src/scripts/presupuesto-d1.ts <insights.json>"); process.exit(2); }
const e = evaluarPresupuestoD1(JSON.parse(readFileSync(file, "utf8")) as InsightD1[]);
console.log(reporteD1(e));
process.exitCode = e.ok ? 0 : 1;
