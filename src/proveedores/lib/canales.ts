// Puro · REQ-11302 (PO, 12-12-2026 00:15 UTC: «todo esto se debe hacer consultando los términos y condiciones de cada
// proveedor y consultando el proceso y los canales autorizados en convenio firmado o provisionalmente en lo acordado en
// hilo de correo mientras se firma convenio»). Antes de que salga un correo a un proveedor, revisa que cada destinatario
// sea canal autorizado para ese proceso según su expediente. Conservadora: si el expediente no dice nada, bloquea.
// Sin red, sin base, sin reloj.
import type { Expediente, Proceso } from "./expediente";

/** Dominios propios: van en copia (PO, Claudia, comercial@) y no son canal del proveedor. */
export const DOMINIOS_INTERNOS = ["travelpuzzle.com.mx"] as const;

export const SIN_CANALES = "sin canales autorizados en el expediente; confírmalo antes de enviar";
export const SIN_EXPEDIENTE_LEIDO = "no pude leer el expediente en R2; confírmalo antes de enviar";

export type ResultadoCanal =
  | { ok: true; base: string; tyc?: string }
  | { ok: false; base?: string; tyc?: string; bloqueos: string[] };

export interface ConsultaCanal {
  /** El expediente parseado; `null` si no está en R2 y `"error"` si R2 no respondió (los dos bloquean). */
  expediente: Expediente | null | "error" | undefined;
  proceso: Proceso;
  para: readonly string[];
  cc?: readonly string[];
  internos?: readonly string[];
}

/** REQ-11302: «convenio v4.1 firmado» si está firmado; si no, «hilo de correo» (lo acordado mientras se firma). */
export function baseCanales(e: Expediente): string {
  if (e.convenio.estado === "firmado") return `convenio ${e.convenio.version ? `${e.convenio.version} ` : ""}firmado`;
  return "hilo de correo";
}

const direccion = (s: string) => (/<([^>]+)>/.exec(s)?.[1] ?? s).trim().toLowerCase();
const esInterno = (c: string, internos: readonly string[]) => internos.some((d) => c.endsWith(`@${d}`));

/**
 * REQ-11302: ¿cada destinatario es canal autorizado para `proceso`? `para` debe estar en los canales de ese proceso; una
 * copia del proveedor vale si el expediente la nombra (cualquier proceso, contactos o «Copias:»). Los correos internos
 * (`DOMINIOS_INTERNOS`) siempre pasan. Si sus T&C dejan el proceso solo al portal o a la API, ningún correo lo es.
 */
export function canalAutorizado(q: ConsultaCanal): ResultadoCanal {
  const e = q.expediente;
  if (e === "error") return { ok: false, bloqueos: [SIN_EXPEDIENTE_LEIDO] };
  if (!e || e.origenCanales === "ninguno") return { ok: false, ...(e?.tyc && { tyc: e.tyc }), bloqueos: [SIN_CANALES] };
  const internos = q.internos ?? DOMINIOS_INTERNOS;
  const base = baseCanales(e);
  const bloqueos: string[] = [];
  const soloPortal = e.soloPortalOApi.includes(q.proceso);
  const permitidos = new Set(soloPortal ? [] : e.canales[q.proceso]);
  for (const c of q.para.map(direccion).filter((x) => !esInterno(x, internos))) {
    if (permitidos.has(c)) continue;
    bloqueos.push(`${c} no es canal autorizado para ${q.proceso} según ${base}${soloPortal ? " (sus T&C piden portal o API)" : ""}`);
  }
  const enCopia = new Set([...Object.values(e.canales).flat(), ...e.conocidos, ...e.copias]);
  for (const c of (q.cc ?? []).map(direccion).filter((x) => !esInterno(x, internos))) {
    if (!enCopia.has(c)) bloqueos.push(`${c} no es canal autorizado para ${q.proceso} según ${base} (va en copia)`);
  }
  const tyc = e.tyc ? { tyc: e.tyc } : {};
  return bloqueos.length ? { ok: false, base, ...tyc, bloqueos } : { ok: true, base, ...tyc };
}

/** REQ-11302: el tipo de borrador → su proceso. Lo que no es reserva, cambio ni pago es seguimiento del acuerdo. */
export function procesoDeTipo(tipo: string): Proceso {
  const t = (tipo ?? "").toLowerCase();
  if (/reserva|booking/.test(t)) return "reservas";
  if (/cancel|cambio|reclam/.test(t)) return "cambios";
  if (/pago|factura|cobro|liquida/.test(t)) return "pagos";
  return "seguimiento";
}

/** REQ-11302: las líneas de «Lo que revisé»: la base (convenio firmado vN o hilo de correo) y los T&C relevantes. */
export function textoCanal(r: ResultadoCanal, proceso: Proceso, e?: Expediente | null | "error"): string {
  const conv = e && e !== "error" ? e.convenio : undefined;
  const base = r.base
    ? `${r.base}${conv?.estado === "firmado" && conv.fecha ? ` (en vigor desde ${conv.fecha})` : ""}${conv?.estado === "negociacion" && conv.version ? ` (convenio en negociación, ${conv.version})` : ""}`
    : undefined;
  const out = [r.ok
    ? `• Canal para ${proceso}: autorizado según ${base}.`
    : `• Canal para ${proceso}: NO autorizado${base ? ` según ${base}` : ""}: ${r.bloqueos.join("; ")}.`];
  if (r.tyc) out.push(`  – T&C de cancelación y cambios: ${r.tyc}`);
  return out.join("\n");
}
