// Puro · REQ-10684, REQ-10678 (plan REQ-10886, PR 2): qué hace Mila con cada cambio de un proveedor sin API.
// Hasta 20 % se aplica solo y se avisa; más de 20 % lo autoriza Adri o Claudia; lo que no está completo queda como propuesta.
// Los motivos no llevan netos (salen en la respuesta HTTP); los textos sí, porque solo van a Adri y Claudia.
import { validarCambio, type Cambio, type TipoCambio } from "./cambios-lista";
import { lineaConcepto, lineaPrecio, type CambioPrecio, type Concepto, type Moneda } from "./tarifas";

export const TOPE_PCT = 20; // REQ-10684, PO 15-11-2026
export const FALTA_VIAJE = "falta elegir el viaje y la opción";
export const NO_COINCIDE = "el neto anterior no coincide con el último aplicado";
export type EstadoCambio = "propuesta" | "por_autorizar" | "por_aplicar" | "aplicado" | "revertido" | "descartado";

export interface CambioPrevio {
  id: string; tipo: TipoCambio; producto: string; concepto: Concepto | null; nombre: string | null; moneda: Moneda | null;
  netoNuevo: number | null; estado: EstadoCambio; tripId: string | null; optionId: string | null; aplicadoEn: string | null;
}
export interface Referencia { vigente: number | null; tripId: string | null; optionId: string | null }
export interface PrecioDe { id: string; producto: string; concepto?: Concepto | null; nombre?: string | null; moneda: Moneda | null }
export interface Decision { estado: EstadoCambio; motivo: string; netoAntes: number | null }

const clave = (s: string | null | undefined) => (s ?? "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ");
const igual = (a: number, b: number) => Math.abs(a - b) <= 0.005;

export const cambioPct = (antes: number, nuevo: number) => ((nuevo - antes) / antes) * 100;

/** Neto vigente (último aplicado del mismo precio) y viaje ligado (el mismo producto, si siempre fue uno solo). */
// REQ-10684
export function referencia(previos: CambioPrevio[], c: PrecioDe): Referencia {
  const mismo = previos.filter((p) => p.id !== c.id && p.tipo === "precio" && clave(p.producto) === clave(c.producto));
  const aplicados = mismo.filter((p) => p.estado === "aplicado" && p.concepto === (c.concepto ?? null) && clave(p.nombre) === clave(c.nombre) && p.moneda === c.moneda)
    .sort((a, b) => (a.aplicadoEn ?? "").localeCompare(b.aplicadoEn ?? ""));
  const ligas = mismo.filter((p) => p.tripId && p.optionId);
  const una = new Set(ligas.map((p) => `${p.tripId}|${p.optionId}`)).size === 1 ? ligas[0] : null;
  return { vigente: aplicados.at(-1)?.netoNuevo ?? null, tripId: una?.tripId ?? null, optionId: una?.optionId ?? null };
}

// REQ-10684, REQ-10678
export function decidirCambio(c: Cambio, ref: Referencia): Decision {
  const propuesta = (motivo: string, netoAntes: number | null = null): Decision => ({ estado: "propuesta", motivo, netoAntes });
  const v = validarCambio(c);
  if (c.tipo !== "precio") return propuesta(v.motivos.join("; "));
  const antes = c.neto.anterior ?? ref.vigente ?? null;
  if (!v.aplicableSolo) return propuesta(v.motivos.join("; "), antes);
  if (!c.concepto) return propuesta("no dice a qué precio aplica (adulto, niño, temporada, extra)");
  if (!antes) return propuesta("falta el neto anterior para medir el cambio");
  if (ref.vigente && !igual(antes, ref.vigente)) return propuesta(NO_COINCIDE, antes);
  if (igual(antes, c.neto.monto)) return { estado: "descartado", motivo: "el neto es el mismo que ya rige", netoAntes: antes };
  if (!ref.tripId || !ref.optionId) return propuesta(FALTA_VIAJE, antes);
  // El margen de 1e-9 evita que un 20 % exacto pase del tope por redondeo binario.
  return Math.abs(cambioPct(antes, c.neto.monto)) <= TOPE_PCT + 1e-9
    ? { estado: "por_aplicar", motivo: "", netoAntes: antes }
    : { estado: "por_autorizar", motivo: `pasa del ${TOPE_PCT} %`, netoAntes: antes };
}

export const codigoCambio = (n: number) => `C-${n}`;

export interface DatosAviso {
  numero: number; producto: string; concepto: Concepto | null; nombre: string | null; netoAntes: number | null; netoNuevo: number | null;
  moneda: Moneda | null; desde: string | null; autorizadoPor: string | null;
}
function detalle(a: DatosAviso, proveedor: string): string {
  const pct = Math.round(cambioPct(a.netoAntes!, a.netoNuevo!) * 10) / 10;
  const linea = lineaConcepto({ concepto: a.concepto!, nombre: a.nombre ?? undefined, netoAntes: a.netoAntes!, netoNuevo: a.netoNuevo! }, a.moneda);
  return `${proveedor}, ${a.producto}. Neto de ${linea} (${pct > 0 ? "+" : ""}${pct} %), desde el ${a.desde}.`;
}
// REQ-10684: siempre se avisa, suba o baje.
export const textoAplicado = (a: DatosAviso, proveedor: string, precios: CambioPrecio[]) =>
  `${codigoCambio(a.numero)} aplicado${a.autorizadoPor ? ` (autorizó ${a.autorizadoPor})` : ""}. ${detalle(a, proveedor)}\nEn la página: ${precios.map(lineaPrecio).join("; ")}.\nSi algo está mal, se revierte en /admin/tarifas.`;
export const textoSolicitud = (a: DatosAviso, proveedor: string) =>
  `${codigoCambio(a.numero)} necesita autorización: pasa del ${TOPE_PCT} %. ${detalle(a, proveedor)}\nLo autoriza cualquiera de los dos en /admin/tarifas. Mientras tanto, la página no cambia.`;
export const textoAutorizado = (a: DatosAviso, proveedor: string) =>
  `${a.autorizadoPor} autorizó ${codigoCambio(a.numero)}. ${detalle(a, proveedor)} El precio cambia en la página ese día.`;
export const textoRevertido = (a: DatosAviso, proveedor: string, quien: string, precios: CambioPrecio[]) =>
  `${quien} revirtió ${codigoCambio(a.numero)} (${proveedor}, ${a.producto}). En la página: ${precios.map(lineaPrecio).join("; ")}.`;
export const textoDetenido = (a: DatosAviso, proveedor: string, motivo: string) =>
  `${codigoCambio(a.numero)} no se aplicó (${proveedor}, ${a.producto}): ${motivo}. Queda como propuesta en /admin/tarifas.`;
