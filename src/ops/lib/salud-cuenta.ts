/**
 * REQ-11095 (auditoría delta 5-12-2026, D07; preventivo de INC-033): decide qué avisar al PO sobre la cuenta de Cloudflare
 * a partir de lo que observó el chequeo horario. Lógica pura: el script de `src/scripts/salud-cuenta.ts` hace el I/O.
 */

export interface RespuestaApi { ok: boolean; status?: number; codigo?: number }
export interface ObservacionCuenta {
  r2: RespuestaApi;
  d1: RespuestaApi;
  /** Filas leídas de D1 hoy (UTC); null si la API de analítica no respondió. */
  lecturasD1Hoy: number | null;
  /** Código HTTP del sitio (0 = no respondió). */
  sitio: { status: number };
}
export type Causa = "r2" | "d1-tope" | "d1-lecturas" | "sitio";
export interface Alerta { causa: Causa; evidencia: string }

/** 70 % del tope diario gratuito de D1 (5,000,000 filas leídas): INC-033 cayó al pasarlo. */
export const UMBRAL_LECTURAS_D1 = 3_500_000;

const api = (r: RespuestaApi) => `HTTP ${r.status ?? "?"}${r.codigo ? ` código ${r.codigo}` : ""}`;

// REQ-11095
export function evaluarSaludCuenta(o: ObservacionCuenta): Alerta[] {
  const out: Alerta[] = [];
  if (!o.r2.ok) out.push({ causa: "r2", evidencia: `R2 no responde (${api(o.r2)}); con 10042 está desactivado y ningún deploy ni rollback pasa` });
  if (!o.d1.ok) out.push({ causa: "d1-tope", evidencia: `D1 no responde (${api(o.d1)}); 7500 = tope diario del plan gratuito` });
  if (o.lecturasD1Hoy !== null && o.lecturasD1Hoy >= UMBRAL_LECTURAS_D1)
    out.push({ causa: "d1-lecturas", evidencia: `D1 lleva ${o.lecturasD1Hoy.toLocaleString("en-US")} filas leídas hoy (umbral ${UMBRAL_LECTURAS_D1.toLocaleString("en-US")})` });
  if (o.sitio.status === 0 || o.sitio.status >= 500) out.push({ causa: "sitio", evidencia: `travelpuzzle.com.mx responde ${o.sitio.status || "sin respuesta"}` });
  return out;
}

// REQ-11095
export function tituloAlerta(fecha: string, causa: Causa): string {
  return `Alerta de cuenta Cloudflare: ${causa} (${fecha})`;
}

/** Un aviso por causa y día: las alertas con título de hoy ya se avisaron. */
// REQ-11095
export function causasNuevas(alertas: Alerta[], titulosExistentes: string[], fecha: string): Alerta[] {
  const ya = new Set(titulosExistentes);
  return alertas.filter((a) => !ya.has(tituloAlerta(fecha, a.causa)));
}
