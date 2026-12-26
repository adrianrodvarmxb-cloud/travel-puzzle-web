/**
 * REQ-11109 (reemplaza REQ-11096; auditoría delta D08, evidencia INC-033): presupuesto de filas leídas de D1 por consulta.
 * No se mide por ruta porque el adaptador de Prisma lee con `stmt.raw()`, que no trae `meta.rows_read`; las «insights»
 * de D1 (`wrangler d1 insights`) sí lo dan por consulta, sin tocar el camino de las páginas. Lógica pura.
 */
export interface InsightD1 { query: string; avgRowsRead: number; totalRowsRead: number; numberOfTimesRun: number }
export interface EvaluacionD1 { ok: boolean; total: number; excedidas: InsightD1[]; exentas?: InsightD1[]; consultas: InsightD1[]; totalReal?: number; dias?: DiaD1[] }
/** REQ-11454: filas leídas reales de un día (GraphQL `d1AnalyticsAdaptiveGroups`, lo mismo que factura Cloudflare). */
export interface DiaD1 { date: string; rowsRead: number }

/** REQ-11454: respuesta del GraphQL de Cloudflare → filas leídas por día (del más viejo al más nuevo). Sin datos = []. */
// REQ-11454
export function totalesPorDiaD1(resp: unknown): DiaD1[] {
  const grupos = (resp as { data?: { viewer?: { accounts?: { d1AnalyticsAdaptiveGroups?: { sum?: { rowsRead?: number }; dimensions?: { date?: string } }[] }[] } } } | null)
    ?.data?.viewer?.accounts?.[0]?.d1AnalyticsAdaptiveGroups ?? [];
  const por = new Map<string, number>();
  for (const g of grupos) {
    const d = g.dimensions?.date, n = Number(g.sum?.rowsRead);
    if (d && Number.isFinite(n)) por.set(d, (por.get(d) ?? 0) + n);
  }
  return [...por].sort(([a], [b]) => a.localeCompare(b)).map(([date, rowsRead]) => ({ date, rowsRead }));
}

// REQ-12420 (PO, 25-12-2026): 10 M al día; el tráfico normal lee ~6 M y Workers Paid incluye 25 mil millones al mes.
export const PRESUPUESTO_D1 = { filasPorEjecucion: 20_000, filasDelDia: 10_000_000 };

/**
 * REQ-11454 (PO, 20-12-2026, tarjeta «Excepción escrita»): armados programados que tienen que leer todo el catálogo
 * (candidatas del inicio, `src/home`; árbol de destinos, `src/destinations/repository.ts` `tours()`). Quedan fuera del
 * límite por ejecución mientras corran hasta `maxVecesDia`; sí cuentan en el total del día.
 */
export const ARMADOS_PROGRAMADOS = {
  maxVecesDia: 24,
  huellas: [/ROW_NUMBER\(\) OVER \(PARTITION BY t\.providerId/, /^\s*SELECT t\."id", t\."externalId", t\."slug", t\."cityId", t\."countryId",[\s\S]*t\."providerTitle"/],
};
const esArmadoProgramado = (c: InsightD1) =>
  c.numberOfTimesRun <= ARMADOS_PROGRAMADOS.maxVecesDia && ARMADOS_PROGRAMADOS.huellas.some((h) => h.test(c.query));

// REQ-11109
// REQ-11454: con `dias`, el total del día es el real del último día completo, no la suma de las consultas listadas.
export function evaluarPresupuestoD1(insights: InsightD1[], p = PRESUPUESTO_D1, dias: DiaD1[] = []): EvaluacionD1 {
  const consultas = [...insights].sort((a, b) => b.totalRowsRead - a.totalRowsRead);
  const total = consultas.reduce((s, c) => s + c.totalRowsRead, 0);
  const pesadas = consultas.filter((c) => c.avgRowsRead > p.filasPorEjecucion);
  const exentas = pesadas.filter(esArmadoProgramado), excedidas = pesadas.filter((c) => !esArmadoProgramado(c)); // REQ-11454
  const totalReal = dias.length ? dias[dias.length - 1].rowsRead : undefined;
  return { ok: excedidas.length === 0 && (totalReal ?? total) < p.filasDelDia, total, excedidas, ...(exentas.length ? { exentas } : {}), consultas, ...(dias.length ? { totalReal, dias } : {}) };
}

const n = (x: number) => Math.round(x).toLocaleString("en-US");

// REQ-11109
export function reporteD1(e: EvaluacionD1, top = 10, p = PRESUPUESTO_D1): string {
  const filas = e.consultas.slice(0, top).map((c) =>
    `| ${c.query.replace(/\s+/g, " ").trim().slice(0, 160).replace(/\|/g, "/")} | ${n(c.avgRowsRead)} | ${n(c.numberOfTimesRun)} | ${n(c.totalRowsRead)} |`);
  const dias = e.dias ?? [];
  const real = dias.length ? ` · total real de D1 (${dias[dias.length - 1].date}): ${n(dias[dias.length - 1].rowsRead)}` : " · total real de D1: no disponible";
  const tendencia = dias.length ? ["", "| Día (UTC) | Filas leídas | Presupuesto |", "|---|---|---|", ...dias.map((d) => `| ${d.date} | ${n(d.rowsRead)} | ${d.rowsRead < p.filasDelDia ? "VERDE" : "ROJO"} |`)] : []; // REQ-11454
  return [`**Resultado: ${e.ok ? "VERDE" : "ROJO"}**${real} · filas leídas (consultas listadas, último día): ${n(e.total)} · consultas sobre el presupuesto por ejecución: ${e.excedidas.length}${e.exentas?.length ? ` · armados programados del catálogo (excepción del PO, 20-12-2026): ${e.exentas.length}` : ""}`,
    ...tendencia, "", "| Consulta | Filas por ejecución | Veces | Filas totales |", "|---|---|---|---|", ...filas, ""].join("\n");
}
