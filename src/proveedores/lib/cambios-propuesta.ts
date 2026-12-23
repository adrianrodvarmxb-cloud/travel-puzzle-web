// Puro · REQ-10670 (plan REQ-10886, PR 3): propuestas de cambios de proveedores en /admin/tarifas.
// Una descripción, programa, vigencia o condición aprobada se carga a mano en la ficha y luego se marca como cargada:
// así la página nunca cambia un texto sola ni dice que cambió sin haber cambiado.
import type { TipoCambio } from "./cambios-lista";
import { codigoCambio, NO_COINCIDE, type CambioPrevio } from "./cambios-regla";

export type AccionPanel = "ligar" | "autorizar" | "cargado" | "revertir" | "descartar";
export const ETIQUETA_TIPO: Record<TipoCambio, string> = { precio: "Precio", descripcion: "Descripción", programa: "Programa", vigencia: "Vigencia", condiciones: "Condiciones", disponibilidad: "Disponibilidad" };

// REQ-10670, REQ-10684
export function accionesDe(f: Pick<CambioPrevio, "tipo" | "estado" | "concepto" | "netoNuevo" | "tripId" | "optionId"> & { netoAntes: number | null; motivo: string }): AccionPanel[] {
  const precio = f.tipo === "precio";
  if (f.estado === "aplicado") return precio ? ["revertir"] : [];
  if (f.estado === "por_aplicar") return precio ? ["descartar"] : ["cargado", "descartar"];
  if (f.estado !== "propuesta" && f.estado !== "por_autorizar") return [];
  const completo = !precio || !!(f.concepto && f.netoAntes && f.netoNuevo && f.tripId && f.optionId && f.motivo !== NO_COINCIDE); // un neto que no cuadra podría subir dos veces el mismo precio
  return [...(precio && f.estado === "propuesta" ? ["ligar" as const] : []), ...(completo ? ["autorizar" as const] : []), "descartar"];
}

// REQ-10670: un solo aviso por lista recibida, para Adri y Claudia.
export function textoPropuestas(xs: { numero: number; proveedor: string; producto: string; tipo: TipoCambio; motivo: string }[]): string | null {
  if (!xs.length) return null;
  const lineas = xs.map((x) => `${codigoCambio(x.numero)}: ${x.proveedor}, ${x.producto}. ${ETIQUETA_TIPO[x.tipo]}${x.tipo === "precio" && x.motivo ? `: ${x.motivo}` : ""}.`);
  return `${xs.length === 1 ? "Hay 1 propuesta" : `Hay ${xs.length} propuestas`} de proveedores por revisar en /admin/tarifas:\n${lineas.join("\n")}\nNada cambia en la página hasta que la aprueben.`;
}
