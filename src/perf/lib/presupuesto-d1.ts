/**
 * REQ-11109 (reemplaza REQ-11096; auditoría delta D08, evidencia INC-033): presupuesto de filas leídas de D1 por consulta.
 * No se mide por ruta porque el adaptador de Prisma lee con `stmt.raw()`, que no trae `meta.rows_read`; las «insights»
 * de D1 (`wrangler d1 insights`) sí lo dan por consulta, sin tocar el camino de las páginas. Lógica pura.
 */
export interface InsightD1 { query: string; avgRowsRead: number; totalRowsRead: number; numberOfTimesRun: number }
export interface EvaluacionD1 { ok: boolean; total: number; excedidas: InsightD1[]; consultas: InsightD1[] }

/** Valores iniciales: se ajustan con las primeras corridas (el tope gratuito diario de D1 es 5,000,000 filas). */
export const PRESUPUESTO_D1 = { filasPorEjecucion: 20_000, filasDelDia: 3_500_000 };

// REQ-11109
export function evaluarPresupuestoD1(insights: InsightD1[], p = PRESUPUESTO_D1): EvaluacionD1 {
  const consultas = [...insights].sort((a, b) => b.totalRowsRead - a.totalRowsRead);
  const total = consultas.reduce((s, c) => s + c.totalRowsRead, 0);
  const excedidas = consultas.filter((c) => c.avgRowsRead > p.filasPorEjecucion);
  return { ok: excedidas.length === 0 && total < p.filasDelDia, total, excedidas, consultas };
}

const n = (x: number) => Math.round(x).toLocaleString("en-US");

// REQ-11109
export function reporteD1(e: EvaluacionD1, top = 10): string {
  const filas = e.consultas.slice(0, top).map((c) =>
    `| ${c.query.replace(/\s+/g, " ").trim().slice(0, 160).replace(/\|/g, "/")} | ${n(c.avgRowsRead)} | ${n(c.numberOfTimesRun)} | ${n(c.totalRowsRead)} |`);
  return [`**Resultado: ${e.ok ? "VERDE" : "ROJO"}** · filas leídas (consultas listadas, último día): ${n(e.total)} · consultas sobre el presupuesto por ejecución: ${e.excedidas.length}`,
    "", "| Consulta | Filas por ejecución | Veces | Filas totales |", "|---|---|---|---|", ...filas, ""].join("\n");
}
