// Puro · REQ-11303 (agente «Reservas», spec firmada 17-12-2026): ¿la ficha de reserva de un proveedor ya sale de su
// acuerdo firmado y basta para que el sistema cobre solo al confirmar (gate C)? Encender cobroAuto sigue siendo OK del PO.
import { motivoConfigInvalida, type ConfigReserva } from "./config";

/** La retención de Stripe dura 7 días: el plazo del proveedor para confirmar debe caber antes de que venza. */
export const RETENCION_HORAS = 168;

// REQ-11303
export function listoParaCobroAuto(c: ConfigReserva, retencionHoras = RETENCION_HORAS): { ok: boolean; motivos: string[] } {
  const motivos: string[] = [];
  const invalida = motivoConfigInvalida(c);
  if (invalida) motivos.push(invalida);
  if (c.fuente?.tipo !== "convenio_firmado") motivos.push("la fuente no es un convenio firmado");
  if (c.plazoHoras == null) motivos.push("plazo para confirmar sin decidir");
  else if (c.plazoHoras >= retencionHoras) motivos.push(`plazo de ${c.plazoHoras} h no cabe en la retención (${retencionHoras} h)`);
  if (!c.terminos?.politica?.tiers.length) motivos.push("sin tramos de cancelación evaluables");
  if (!c.datosObligatorios.length) motivos.push("sin datos obligatorios");
  return { ok: motivos.length === 0, motivos };
}
