// Puro · REQ-11348, REQ-11349 y REQ-11352 (frente #1206): lo que se le dice al proveedor cuando el viajero cancela o pide
// otra fecha por Mila. Sale por el canal autorizado (el de la solicitud o el de su config de reservas), en el mismo hilo
// [TP-…], en su idioma, con su saludo, su trato y la firma del método. Sin montos, netos ni cuentas: si el texto trae
// algo así, no sale (null) y se avisa al PO.
import { armarCorreo, type Correo } from "@/proveedores/lib/correo";
import { firmaSeguimiento } from "@/proveedores/lib/metodo-seguimiento";
import { bloqueosSolicitud, folioReserva, saludoDe, traeDatosDeDinero } from "./solicitud";
import type { EstadoSolicitud } from "./estado";
import type { Trato } from "./config";

/** A quién y cómo se le escribe: de la solicitud que ya salió o de la config de reservas válida. */
export interface CanalProveedor {
  proveedorId: string; para: string[]; cc: string[]; idioma: "es" | "en"; saludo: string | null; trato: Trato;
  /** Message-ID del correo de la solicitud (hilo); null = hilo nuevo con [TP-…] en el asunto. */
  inReplyTo: string | null;
}

export type TipoAviso = "cancelacion" | "cambio_fecha";

const T = {
  es: {
    cancelacion: { asunto: "Cancelación", usted: "El viajero canceló esta reserva. Les pedimos darla de baja y confirmarnos la cancelación respondiendo este correo.", tu: "El viajero canceló esta reserva. Te pedimos darla de baja y confirmarnos la cancelación respondiendo este correo." },
    pendiente: { usted: "Si todavía no la habían confirmado, ya no hace falta: el enlace de la solicitud quedó sin efecto.", tu: "Si todavía no la habías confirmado, ya no hace falta: el enlace de la solicitud quedó sin efecto." },
    devolucion: { usted: "Según sus términos de cancelación, les pedimos indicarnos cuánto devuelven y cuándo.", tu: "Según tus términos de cancelación, te pedimos indicarnos cuánto devuelven y cuándo." },
    cambio: { asunto: "Cambio de fecha", usted: (a: string, b: string) => `El viajero pide cambiar la fecha de esta reserva: del ${a} al ${b}. La reserva original sigue en pie hasta que nos confirmen lugar en la nueva fecha. Les pedimos responder este correo con su número de confirmación, o decirnos si no hay lugar.`,
      tu: (a: string, b: string) => `El viajero pide cambiar la fecha de esta reserva: del ${a} al ${b}. La reserva original sigue en pie hasta que nos confirmes lugar en la nueva fecha. Te pedimos responder este correo con tu número de confirmación, o decirnos si no hay lugar.` },
    cierre: { usted: "Quedamos atentos. Muchas gracias por su apoyo.", tu: "Quedamos atentos. ¡Muchas gracias!" },
    folio: "Folio", servicio: "Servicio", fecha: "Fecha",
  },
  en: {
    cancelacion: { asunto: "Cancellation", usted: "The traveler cancelled this booking. Please cancel it on your side and confirm the cancellation by replying to this email." },
    pendiente: { usted: "If you had not confirmed it yet, there is no need to: the request link is no longer valid." },
    devolucion: { usted: "According to your cancellation terms, please let us know how much you refund and when." },
    cambio: { asunto: "Date change", usted: (a: string, b: string) => `The traveler asks to change the date of this booking: from ${a} to ${b}. The original booking stands until you confirm availability on the new date. Please reply to this email with your confirmation number, or tell us if there is no availability.` },
    cierre: { usted: "Thank you very much for your help." },
    folio: "Reference", servicio: "Service", fecha: "Date",
  },
} as const;

export interface DatosAvisoGestion {
  tipo: TipoAviso; ref: string; viaje: string; fecha: string; hora?: string | null;
  /** cambio_fecha: la nueva fecha (y hora). */
  nueva?: { fecha: string; hora?: string | null };
  /** cancelacion: la solicitud seguía abierta (el enlace se invalidó). */
  estabaPendiente?: boolean;
  /** cancelacion: hubo cobro y se pide la devolución según sus términos (nunca un monto). */
  pedirDevolucion?: boolean;
}

const cuando = (f: string, h?: string | null) => `${f}${h ? ` ${h}` : ""}`;

// REQ-11348, REQ-11349, REQ-11352
export function armarAvisoGestion(c: CanalProveedor, a: DatosAvisoGestion): Correo | null {
  const en = c.idioma === "en";
  const t = en ? T.en : T.es;
  const tu = !en && c.trato === "tu";
  const k = (o: { usted: string; tu?: string }) => (tu && o.tu ? o.tu : o.usted);
  const folio = folioReserva(a.ref);
  const lineas = [`${t.folio}: ${folio}`, `${t.servicio}: ${a.viaje.trim()}`, `${t.fecha}: ${cuando(a.fecha, a.hora)}`];
  let asunto: string, parrafos: string[];
  if (a.tipo === "cambio_fecha") {
    if (!a.nueva?.fecha) return null;
    const f = t.cambio;
    const texto = tu && "tu" in f ? f.tu : f.usted;
    asunto = f.asunto;
    parrafos = [texto(cuando(a.fecha, a.hora), cuando(a.nueva.fecha, a.nueva.hora))];
  } else {
    asunto = t.cancelacion.asunto;
    parrafos = [k(t.cancelacion), a.estabaPendiente ? k(t.pendiente) : "", a.pedirDevolucion ? k(t.devolucion) : ""].filter(Boolean);
  }
  const cuerpo = [saludoDe({ saludo: c.saludo, idioma: c.idioma, trato: c.trato }), "", ...parrafos, "", ...lineas, "", k(t.cierre)].join("\n");
  const titulo = `${c.inReplyTo ? "Re: " : ""}[${folio}] ${asunto} · ${a.viaje.trim()}`;
  if (traeDatosDeDinero(`${titulo}\n${cuerpo}`)) return null;
  const firma = firmaSeguimiento(c.proveedorId, c.idioma);
  if (bloqueosSolicitud(`${titulo}\n${cuerpo}\n${firma}`, [folio]).length) return null;
  const base = armarCorreo({ para: c.para, asunto: titulo, cuerpo, idioma: c.idioma, inReplyTo: c.inReplyTo ?? undefined, firma });
  if (!base) return null;
  const llave = a.tipo === "cambio_fecha" ? `cambio-${a.nueva!.fecha}` : "cancelacion";
  return { ...base, cc: [...base.cc, ...c.cc.filter((x) => !base.cc.includes(x))], idempotencyKey: `reserva-${folio}-${c.proveedorId}-${llave}` };
}

/** Mismas abiertas que repo.ts (ABIERTAS): el enlace todavía puede confirmar. */
const ABIERTAS_GESTION: readonly EstadoSolicitud[] = ["pendiente_aprobacion", "enviada", "recordada", "revision"];

/** REQ-11348: qué pasa con la solicitud al proveedor cuando el viajero cancela. */
export function alCancelar(estado: EstadoSolicitud): "invalidar" | "confirmada" | "nada" {
  if (ABIERTAS_GESTION.includes(estado)) return "invalidar";
  return estado === "confirmada" ? "confirmada" : "nada";
}

/** REQ-11348: el proveedor ya la conocía (salió el correo): hay que avisarle. Una que esperaba el «sí B-…» nunca salió. */
export const proveedorLaConoce = (estado: EstadoSolicitud) => estado !== "pendiente_aprobacion" && estado !== "rechazada" && estado !== "vencida";

/** REQ-11348: aviso al PO cuando no se le pudo escribir al proveedor por su canal autorizado (nunca al correo comercial). */
export function avisoSinCanal(a: { tipo: TipoAviso; folio: string; viaje: string; proveedor: string; motivo: string; fecha: string; nueva?: string }) {
  const que = a.tipo === "cancelacion" ? "canceló" : `pidió cambiar la fecha al ${a.nueva ?? "?"}`;
  return {
    asunto: `${folioReserva(a.folio)}: avísale al proveedor (Mila no pudo)`,
    texto: `El viajero ${que} por Mila (${a.viaje}, ${a.fecha}). No se le escribió a ${a.proveedor || "el proveedor"}: ${a.motivo}. Avísale por su canal autorizado (convenio o hilo) y anótalo en /admin/solicitudes.`,
  };
}
