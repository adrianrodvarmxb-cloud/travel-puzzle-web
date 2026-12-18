/**
 * REQ-11530 (H-53): prueba de carga que emula el tráfico de los referentes (Viator, GetYourGuide, Civitatis): la
 * mayoría entra directo a la ficha desde un buscador, luego a páginas de destino, búsqueda e inicio. Lógica pura; el
 * script `src/scripts/prueba-carga.ts` hace las peticiones. Previews y producción comparten la misma D1, así que el
 * tope de carga y el freno valen igual en los dos.
 */

export type Muestra = { ruta: string; status: number; ms: number; d1Saturada: boolean };

export const CARGA = {
  // Pesos por tipo de página (de cada 20 visitas), al estilo de los referentes.
  mezcla: [
    { tipo: "ficha", peso: 8, rutas: [
      "/destinos/ar/el-calafate/minitrekking-glaciar-perito-moreno",
      "/destinos/co/medellin/tour-comuna-trece-con-guias-locales-reales",
      "/destinos/co/bogota/colombia-esencial-bogota-medellin-y-cartagena-8-dias-dco-co-c08-001",
      "/viajes/reino-unido/bus-turistico-hop-on-hop-off-en-londres-bbt-gb-m01-010",
      "/en/destinos/ar/el-calafate/minitrekking-glaciar-perito-moreno",
    ] },
    { tipo: "destino", peso: 5, rutas: [
      "/destinos/mx/ciudad-de-mexico", "/destinos/ar/bariloche", "/destinos/fr/paris", "/destinos/gb/edimburgo", "/destinos/ar",
    ] },
    { tipo: "busqueda", peso: 3, rutas: ["/tours?search=bariloche", "/tours?search=trekking", "/tours?search=museos"] },
    { tipo: "inicio", peso: 2, rutas: ["/", "/en/"] },
    { tipo: "listado", peso: 1, rutas: ["/tours", "/destinos"] },
    { tipo: "contenido", peso: 1, rutas: ["/blog/china/visa-china-para-mexicanos", "/guias"] },
    // Consulta y reserva (PO 18-12-2026: «debe soportar integralmente ese tráfico de consulta de reserva»): pasos de
    // reserva y las API que pide el navegador; /api nunca pasa por la caché del borde. Solo lecturas.
    { tipo: "reserva", peso: 2, rutas: [
      "/reservar/minitrekking-glaciar-perito-moreno", "/reservar/minitrekking-glaciar-perito-moreno?paso=people",
      "/reservar/minitrekking-glaciar-perito-moreno?paso=details", "/en/reservar/minitrekking-glaciar-perito-moreno",
    ] },
    { tipo: "api", peso: 3, rutas: [
      "/api/search/suggest?q=paris&language=es", "/api/search/suggest?q=cancun&language=es", "/api/search/suggest?q=mach&language=es",
      "/api/search/suggest?q=roma&language=es", "/api/search/suggest?q=tokio&language=es", "/api/search/suggest?q=barcel&language=es",
      "/api/precio-local?solo=moneda", "/api/tours/viajes?lang=es", "/api/guias/ciudades",
    ] },
  ],
  // Escalones de peticiones por segundo; el tope (6 rps ≈ 21,600 por hora) no se sube sin OK del PO.
  etapas: [{ rps: 1, s: 45 }, { rps: 2, s: 45 }, { rps: 4, s: 60 }, { rps: 6, s: 60 }],
  // Pico de una nota en un medio nacional (Milenio, PO 18-12-2026): la mayoría entra a la página que enlaza la nota
  // (puede ser cualquier página: inicio, destinos, fichas, blog) y de ahí busca, consulta y reserva. Tope 30 rps (≈108,000 visitas por hora); freno igual que arriba.
  pico: {
    mezcla: { inicio: 8, ficha: 6, destino: 3, busqueda: 2, listado: 1, contenido: 1, reserva: 2, api: 4 } as Record<string, number>,
    etapas: [{ rps: 10, s: 45 }, { rps: 20, s: 45 }, { rps: 30, s: 45 }],
    meta: { rps: 30, p95Ms: 3000, tasaError: 0.01 },
  },
  // Meta (goal): en el escalón de 4 rps, p95 ≤ 3 s y menos de 1 % de errores.
  meta: { rps: 4, p95Ms: 3000, tasaError: 0.01 },
  // Freno automático, evaluado sobre la ventana reciente.
  freno: { ventanaS: 10, minMuestras: 20, tasaError: 0.05, p95Ms: 8000 },
  timeoutMs: 15000,
} as const;

/** Percentil por rango más cercano. REQ-11530 */
export function percentil(xs: readonly number[], p: number): number {
  if (!xs.length) return 0;
  const o = [...xs].sort((a, b) => a - b);
  return o[Math.max(0, Math.ceil((p / 100) * o.length) - 1)];
}

const esError = (s: Muestra) => s.status === 0 || s.status >= 500;

/** Resumen de un escalón: 5xx y «sin respuesta» son error; un 4xx no. REQ-11530 */
export function resumir(muestras: readonly Muestra[], segundos: number) {
  const ms = muestras.map((s) => s.ms);
  const errores = muestras.filter(esError).length;
  return {
    n: muestras.length,
    errores,
    tasaError: muestras.length ? errores / muestras.length : 0,
    d1Saturada: muestras.filter((s) => s.d1Saturada).length,
    rps: segundos ? muestras.length / segundos : 0,
    p50: percentil(ms, 50),
    p95: percentil(ms, 95),
    p99: percentil(ms, 99),
  };
}

/**
 * Ruta número i de la mezcla, por turnos ponderados (determinista). Con `fichas` (cola larga del sitemap), cada visita
 * a ficha va a una ficha distinta, como el tráfico de buscadores de los referentes, que casi nunca repite página. REQ-11530
 */
export function elegirRuta(i: number, fichas: readonly string[] = [], pesos?: Record<string, number>): string {
  const mezcla = CARGA.mezcla.map((g) => ({ ...g, peso: pesos?.[g.tipo] ?? g.peso })).filter((g) => g.peso > 0);
  const total = mezcla.reduce((s, g) => s + g.peso, 0);
  let k = i % total;
  const vuelta = Math.floor(i / total);
  for (const g of mezcla) {
    if (k < g.peso && g.tipo === "ficha" && fichas.length) return fichas[(vuelta * g.peso + k) % fichas.length];
    if (k < g.peso) return g.rutas[(vuelta * g.peso + k) % g.rutas.length];
    k -= g.peso;
  }
  return "/";
}

/** Motivo para frenar la prueba, o null si puede seguir. REQ-11530 */
export function debeFrenar(ventana: readonly Muestra[]): string | null {
  if (ventana.some((s) => s.d1Saturada)) return "D1 avisa saturación (D1 DB is overloaded)";
  if (ventana.length < CARGA.freno.minMuestras) return null;
  const r = resumir(ventana, 1);
  if (r.tasaError > CARGA.freno.tasaError) return `errores ${(r.tasaError * 100).toFixed(1)} % > ${CARGA.freno.tasaError * 100} %`;
  if (r.p95 > CARGA.freno.p95Ms) return `p95 ${r.p95} ms > ${CARGA.freno.p95Ms} ms`;
  return null;
}
