// Puro · REQ-11665, REQ-11666 (ola 1 de REQ-11657, agente Reservas): lo que toca con el operador antes del viaje de una
// reserva ya confirmada. Pago: el agente NUNCA paga; recuerda al PO la fecha de la factura. Guía: se le pide al operador por
// el hilo de la reserva (borrador con «sí B-…»). Sin montos, netos ni cuentas (repo público). Sin Date.now(): `ahora` llega.
import { armarCorreo, type Correo } from "@/proveedores/lib/correo";
import { firmaSeguimiento } from "@/proveedores/lib/metodo-seguimiento";
import { bloqueosSolicitud, saludoDe } from "./solicitud";
import type { Trato } from "./config";
import type { Ref } from "./avisos";

export type TareaOperador = "pago" | "guia";
export interface AntesDelViaje { pagoDias?: number; guiaDias?: number; fuente: string }

const DIA = 86_400_000;

/** Días enteros que faltan para la llegada (fecha YYYY-MM-DD, medianoche UTC). NaN si la fecha no se entiende. */
export const diasParaLlegada = (fecha: string, ahora: Date) => Math.floor((Date.parse(`${fecha}T00:00:00Z`) - ahora.getTime()) / DIA);

// REQ-11665, REQ-11666
export function tareasDebidas(fecha: string, ahora: Date, a: AntesDelViaje | null | undefined, hechas: readonly string[]): TareaOperador[] {
  const dias = diasParaLlegada(fecha, ahora);
  if (!a || !Number.isFinite(dias) || dias < 0) return [];
  const out: TareaOperador[] = [];
  if (a.pagoDias != null && dias <= a.pagoDias && !hechas.includes("pago")) out.push("pago");
  if (a.guiaDias != null && dias <= a.guiaDias && !hechas.includes("guia")) out.push("guia");
  return out;
}

// REQ-11665
export function avisoPagoOperador(r: Ref, p: { fecha: string; pagoDias: number; pago: string; confirmacion: string | null; fuente: string }) {
  return {
    asunto: `${r.folio}: toca pagarle a ${r.proveedor}`,
    texto: `${r.proveedor} confirmó ${r.viaje} (llegada ${p.fecha}${p.confirmacion ? `, confirmación ${p.confirmacion}` : ""}). ` +
      `Faltan ${p.pagoDias} días o menos para la llegada: revisa la fecha límite de pago en la factura que mandó con la confirmación y págala desde la cuenta del Anexo 4.\n` +
      `Regla del proveedor: ${p.pago}\nFuente: ${p.fuente}\nEl agente no paga nada: solo te lo recuerda una vez.`,
  };
}

const GUIA = {
  usted: (folio: string, fecha: string) => `Para la reserva ${folio} con llegada el ${fecha}, ¿nos pueden compartir el nombre y el teléfono del guía en destino? Se los pasamos al viajero junto con su comprobante.\n\nMuchas gracias por su apoyo.`,
  tu: (folio: string, fecha: string) => `Para la reserva ${folio} con llegada el ${fecha}, ¿nos puedes compartir el nombre y el teléfono del guía en destino? Se los pasamos al viajero junto con su comprobante.\n\n¡Muchas gracias!`,
  en: (folio: string, fecha: string) => `For booking ${folio} arriving on ${fecha}, could you please share the name and phone number of the guide at destination? We will pass them on to the traveler with their voucher.\n\nThank you very much for your help.`,
};

// REQ-11666
export function correoGuia(p: { proveedorId: string; saludo?: string | null; trato?: Trato; para: string[]; cc: string[]; folio: string; viaje: string; fecha: string; idioma: "es" | "en"; messageId: string | null }): Correo | null {
  const trato: Trato = p.trato ?? "usted";
  const asunto = `Re: [${p.folio}] ${p.idioma === "en" ? "Guide at destination" : "Guía en destino"} · ${p.viaje}`;
  const cuerpo = `${saludoDe({ saludo: p.saludo ?? null, idioma: p.idioma, trato })}\n\n${(p.idioma === "en" ? GUIA.en : trato === "tu" ? GUIA.tu : GUIA.usted)(p.folio, p.fecha)}`;
  const firma = firmaSeguimiento(p.proveedorId, p.idioma);
  if (bloqueosSolicitud(`${asunto}\n${cuerpo}\n${firma}`, [p.folio]).length) return null;
  const c = armarCorreo({ para: p.para, asunto, cuerpo, idioma: p.idioma, inReplyTo: p.messageId ?? undefined, firma });
  if (!c) return null;
  return { ...c, cc: [...c.cc, ...p.cc.filter((x) => !c.cc.includes(x))], idempotencyKey: `reserva-${p.folio}-guia` };
}
