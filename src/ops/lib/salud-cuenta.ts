/**
 * REQ-11095 (auditoría delta 5-12-2026, D07; preventivo de INC-033): decide qué avisar al PO sobre la cuenta de Cloudflare
 * a partir de lo que observó el chequeo horario. Lógica pura: el script de `src/scripts/salud-cuenta.ts` hace el I/O.
 */
import { PRESUPUESTO_D1 } from "../../perf/lib/presupuesto-d1";

export interface RespuestaApi { ok: boolean; status?: number; codigo?: number }
export interface ObservacionCuenta {
  r2: RespuestaApi;
  d1: RespuestaApi;
  /** Filas leídas de D1 hoy (UTC); null si la API de analítica no respondió. */
  lecturasD1Hoy: number | null;
  /** Código HTTP del sitio (0 = no respondió). */
  sitio: { status: number };
  /** REQ-11121: operaciones de KV en lo que va del mes (UTC); null o ausente si la analítica no respondió. */
  kvMes?: { lecturas: number; escrituras: number } | null;
  /** REQ-11236: problema de la búsqueda de Mila (de `evaluarSaludAgente`); null o ausente si va bien. */
  agente?: string | null;
}
export type Causa = "r2" | "d1-tope" | "d1-lecturas" | "sitio" | "kv-uso" | "agente";
export interface Alerta { causa: Causa; evidencia: string }

// REQ-12420: el mismo valor del presupuesto diario. Si la cuenta vuelve al plan gratuito (INC-033) avisa «d1-tope».
export const UMBRAL_LECTURAS_D1 = PRESUPUESTO_D1.filasDelDia;

/** REQ-11121: incluido al mes en Workers Paid (10 M lecturas, 1 M escrituras); se avisa al 50 % (gate C del plan de KV). */
export const KV_INCLUIDO_MES = { lecturas: 10_000_000, escrituras: 1_000_000 };
export const KV_UMBRAL = 0.5;

const api = (r: RespuestaApi) => `HTTP ${r.status ?? "?"}${r.codigo ? ` código ${r.codigo}` : ""}`;

// REQ-11095
export function evaluarSaludCuenta(o: ObservacionCuenta): Alerta[] {
  const out: Alerta[] = [];
  if (!o.r2.ok) out.push({ causa: "r2", evidencia: `R2 no responde (${api(o.r2)}); con 10042 está desactivado y ningún deploy ni rollback pasa` });
  if (!o.d1.ok) out.push({ causa: "d1-tope", evidencia: `D1 no responde (${api(o.d1)}); 7500 = tope diario del plan gratuito` });
  if (o.lecturasD1Hoy !== null && o.lecturasD1Hoy >= UMBRAL_LECTURAS_D1)
    out.push({ causa: "d1-lecturas", evidencia: `D1 lleva ${o.lecturasD1Hoy.toLocaleString("en-US")} filas leídas hoy (umbral ${UMBRAL_LECTURAS_D1.toLocaleString("en-US")})` });
  // REQ-11121
  if (o.kvMes) {
    const n = (x: number) => x.toLocaleString("en-US");
    const pasados = (["lecturas", "escrituras"] as const).filter((k) => o.kvMes![k] >= KV_INCLUIDO_MES[k] * KV_UMBRAL);
    if (pasados.length) out.push({ causa: "kv-uso", evidencia: `KV lleva este mes ${pasados.map((k) => `${n(o.kvMes![k])} ${k} de ${n(KV_INCLUIDO_MES[k])} incluidas`).join(" y ")} (aviso al 50 %)` });
  }
  if (o.sitio.status === 0 || o.sitio.status >= 500) out.push({ causa: "sitio", evidencia: `travelpuzzle.com.mx responde ${o.sitio.status || "sin respuesta"}` });
  if (o.agente) out.push({ causa: "agente", evidencia: o.agente }); // REQ-11236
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
