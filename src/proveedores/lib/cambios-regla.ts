// Puro · REQ-10684 (PO, 15-11-2026: hasta 20 % se aplica sola y siempre avisa; más de 20 % pide autorización a Claudia o
// Adrián) sobre la lista de REQ-10885. Sin I/O: quién guarda, aplica y avisa es el PR 2 del plan (pide migración).
// Los textos al PO no llevan el neto (REQ-10717).
import { validarCambio, type CambioPrecio } from "./cambios-lista";

export const TOPE_PCT = 20;

export interface NetoVigente { monto: number; moneda: CambioPrecio["neto"]["moneda"] }
export interface Decision { decision: "aplicar" | "autorizacion" | "propuesta"; pct?: number; motivos: string[] }

// REQ-10684 · REQ-10678
export function decidirCambio(c: CambioPrecio, vigente: NetoVigente | undefined): Decision {
  const { motivos } = validarCambio(c);
  if (!vigente || !(vigente.monto > 0)) motivos.push("sin neto vigente en el anexo");
  else if (vigente.moneda !== c.neto.moneda) motivos.push("la moneda no es la del anexo");
  if (motivos.length || !vigente) return { decision: "propuesta", motivos };
  // En centavos: 20 % exacto aplica sin errores de coma flotante.
  const antes = Math.round(vigente.monto * 100);
  const dif = Math.round(c.neto.monto * 100) - antes;
  return { decision: Math.abs(dif) * 100 <= TOPE_PCT * antes ? "aplicar" : "autorizacion", pct: (dif * 100) / antes, motivos };
}

// REQ-10684
export function textoAvisoCambio(numero: number, c: CambioPrecio, d: Decision): string {
  const pct = d.pct === undefined ? "" : ` (${d.pct > 0 ? "+" : ""}${Math.round(d.pct * 10) / 10} %)`;
  const que = `C-${numero} · ${c.proveedor} · ${c.producto} · desde ${c.desde}${pct}`;
  if (d.decision === "aplicar") return `Tarifa aplicada: ${que}.`;
  if (d.decision === "autorizacion") return `Cambio de más de ${TOPE_PCT} %, no aplicado: ${que}. Para aplicarlo responde «autorizo C-${numero}».`;
  return `Cambio sin aplicar, por revisar: ${que}. ${d.motivos.join("; ")}.`;
}
