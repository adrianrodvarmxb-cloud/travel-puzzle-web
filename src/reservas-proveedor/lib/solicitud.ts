// Puro · REQ-11255 (plan REQ-11153, gate A firmado): el correo de solicitud de reserva al proveedor.
// Folio en el asunto para leer la respuesta en el mismo hilo, datos que pide su convenio, plazo en la hora del
// proveedor y dos enlaces firmados (confirmar / no hay lugar) que llegan ya armados (token.ts).
// Nunca lleva montos de venta, netos, comisiones ni cuentas: si el texto final trae algo así, no sale (null).
// REQ-11290: sale como Adri le escribe a ese proveedor: su saludo exacto, tú o usted, su idioma y la firma del método
// (firmaSeguimiento: Adri para Exotic, Tangol, FREETOUR y BeMyGuest; Claudia para los demás). Si revisarSeguimiento
// marca algo en nuestro texto (netos, abogado, fecha límite, «versión final», montos), no sale.
import { armarCorreo, type Correo } from "@/proveedores/lib/correo";
import { fechaLocal } from "@/proveedores/lib/horario";
import { firmaSeguimiento, revisarSeguimiento } from "@/proveedores/lib/metodo-seguimiento";
import { destinatariosReserva, type ConfigReserva, type DatoReserva, type Trato } from "./config";

export interface Pide { cancelacion?: boolean; emergencia?: boolean; /** REQ-12423 */ sinCompras?: boolean }

export interface DatosSolicitud {
  ref: string; // folio del TripRequest
  viaje: string; // nombre del tour o viaje tal como lo conoce el proveedor
  fecha: string; // AAAA-MM-DD
  hora?: string | null; // HH:MM
  personas: number;
  puntoEncuentro?: string | null;
  /** Lo que dio el cliente para cada dato del convenio (sin montos). */
  datos: Partial<Record<DatoReserva, string>>;
  /** REQ-11370: adultos, menores con sus edades e infantes; la opción elegida y los comentarios ya limpios (sin correo ni teléfono). */
  desglose?: { adultos: number; menores: number; edades: number[]; infantes: number };
  opcion?: string | null;
  comentarios?: string | null;
  /** REQ-11871, REQ-11872: lo que además se le pide al proveedor en su confirmación. */
  pide?: Pide;
}
export interface Enlaces { confirmar: string; rechazar: string }

export const ETIQUETAS: Record<DatoReserva, { es: string; en: string }> = {
  nombres: { es: "Nombres de los viajeros", en: "Travelers' names" },
  pasaporte: { es: "Pasaportes", en: "Passports" },
  documento: { es: "Documento de identidad", en: "ID document" },
  fechas: { es: "Fechas", en: "Dates" },
  vuelos: { es: "Vuelos", en: "Flights" },
  dieta: { es: "Alimentación especial", en: "Dietary requirements" },
  necesidades: { es: "Necesidades especiales", en: "Special needs" },
  habitaciones: { es: "Habitaciones", en: "Rooms" },
  regimen: { es: "Régimen de comidas", en: "Meal plan" },
  recogida: { es: "Punto de recogida", en: "Pick-up point" },
  contacto: { es: "Contacto del viajero", en: "Traveler contact" },
};

/** REQ-11290: saludo formal cuando no hay análisis del proveedor (o no hay persona a quien saludar). */
export const SALUDO_GENERICO = {
  es: { usted: "Estimado equipo de reservas:", tu: "Hola, equipo de reservas:" },
  en: { usted: "Dear Reservations Team,", tu: "Hi Reservations Team," },
} as const;

const ES_USTED = {
  asunto: "Solicitud de reserva",
  intro: "Les pedimos confirmar disponibilidad para esta reserva:",
  folio: "Folio", viaje: "Servicio", fecha: "Fecha", hora: "Hora", personas: "Personas", punto: "Punto de encuentro",
  adultos: "Adultos", menores: "Menores", edades: "edades", infantes: "Infantes", opcion: "Opción", comentarios: "Comentarios del viajero", // REQ-11370
  pendiente: "pendiente: se lo enviamos en cuanto lo tengamos",
  plazo: "Les pedimos responder antes del",
  confirmar: "Confirmo la reserva (pide su número de confirmación y el nombre de quien confirma):",
  rechazar: "No hay lugar:",
  nota: "Los enlaces son de un solo uso y vencen en el plazo. Si algo cambia (hora, punto o personas), respondan este correo sin cambiar el asunto y lo revisamos con el viajero antes de confirmar.",
  pideCancelacion: "Al confirmar, les pedimos escribir el importe de cancelación de esta reserva y qué partes no son reembolsables y desde cuándo.", // REQ-11871
  pideSinCompras: "No compren nada no reembolsable sin nuestro sí por escrito.", // REQ-12423
  pideEmergencia: "Al confirmar, les pedimos el teléfono de emergencias 24 h para el viajero.", // REQ-11872
  cierre: "Quedamos atentos. Muchas gracias por su apoyo.",
};
// REQ-11290: de tú, como Adri le escribe a quien tutea (Tangol: «Hola Hernán:»).
const ES_TU: typeof ES_USTED = {
  ...ES_USTED,
  intro: "Te pedimos confirmar disponibilidad para esta reserva:",
  pendiente: "pendiente: te lo enviamos en cuanto lo tengamos",
  plazo: "Te pedimos responder antes del",
  confirmar: "Confirmo la reserva (te pide tu número de confirmación y el nombre de quien confirma):",
  nota: "Los enlaces son de un solo uso y vencen en el plazo. Si algo cambia (hora, punto o personas), responde este correo sin cambiar el asunto y lo revisamos con el viajero antes de confirmar.",
  pideCancelacion: "Al confirmar, te pedimos escribir el importe de cancelación de esta reserva y qué partes no son reembolsables y desde cuándo.",
  pideSinCompras: "No compres nada no reembolsable sin nuestro sí por escrito.", // REQ-12423
  pideEmergencia: "Al confirmar, te pedimos el teléfono de emergencias 24 h para el viajero.",
  cierre: "Quedamos atentos. ¡Muchas gracias!",
};
const EN: typeof ES_USTED = {
  asunto: "Booking request",
  intro: "Please confirm availability for this booking:",
  folio: "Reference", viaje: "Service", fecha: "Date", hora: "Time", personas: "Travelers", punto: "Meeting point",
  adultos: "Adults", menores: "Children", edades: "ages", infantes: "Infants", opcion: "Option", comentarios: "Traveler's comments", // REQ-11370
  pendiente: "pending: we will send it as soon as we have it",
  plazo: "Please reply before",
  confirmar: "I confirm the booking (asks for your confirmation number and the name of the person confirming):",
  rechazar: "No availability:",
  // REQ-11290: sin «deadline» (el método no pone fecha límite como tal; el plazo ya va arriba como «reply before»).
  nota: "Both links can be used only once and expire at that time. If anything changes (time, meeting point or travelers), reply to this email keeping the subject and we will check it with the traveler before confirming.",
  pideCancelacion: "When you confirm, please state the cancellation charge for this booking, and which parts are non-refundable and from when.",
  pideSinCompras: "Please do not buy anything non-refundable without our written approval.", // REQ-12423
  pideEmergencia: "When you confirm, please include the 24 h emergency phone for the traveler.",
  cierre: "Thank you very much for your help.",
};

// REQ-11290: los textos según idioma y trato (en inglés no hay tú/usted).
const textos = (idioma: "es" | "en", trato: Trato) => (idioma === "en" ? EN : trato === "tu" ? ES_TU : ES_USTED);

// REQ-11290: el saludo exacto del proveedor, o el genérico formal de su idioma.
export const saludoDe = (c: Pick<ConfigReserva, "saludo" | "idioma" | "trato">): string => c.saludo?.trim() || SALUDO_GENERICO[c.idioma][c.trato];

/**
 * REQ-11290: revisarSeguimiento sobre NUESTRO texto. Lo que dio el viajero (pasaportes, documentos, teléfonos), el folio
 * (TP-SOL-AAAAMMDD-…) y los enlaces firmados se tapan antes: son números legítimos que sinMontos confundiría con una cuenta. Los montos en esos
 * datos los sigue frenando traeDatosDeDinero sobre el texto completo.
 */
export function bloqueosSolicitud(texto: string, propios: string[]): string[] {
  const tapado = propios.map((v) => v.trim()).filter((v) => v.length > 0).sort((a, b) => b.length - a.length)
    .reduce((t, v) => t.split(v).join("…"), texto);
  return revisarSeguimiento(tapado);
}

// REQ-11255: el folio con el prefijo TP- (el de TripRequest ya lo trae).
export const folioReserva = (ref: string) => (/^TP-/i.test(ref.trim()) ? ref.trim().toUpperCase() : `TP-${ref.trim().toUpperCase()}`);

// REQ-11255: hora del corte en la zona del proveedor, sin depender del idioma del servidor (INC-001).
export function horaProveedor(iso: string, tz: string): string {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${fechaLocal(iso, tz)} ${p.hour}:${p.minute} (${tz})`;
}

/** REQ-11255: montos, netos, comisiones o datos de cuenta que nunca van al proveedor en una solicitud. */
const DINERO = /(\$\s?\d|\d\s?(mxn|usd|eur|€)|\b(mxn|usd|eur)\s?\d|\bneto|\bnet rate|comisi[oó]n|commission|clabe|iban|swift|cuenta bancaria|bank account|n[uú]mero de cuenta|account number|precio de venta|sale price)/i;
export const traeDatosDeDinero = (texto: string) => DINERO.test(texto);

export interface Solicitud { correo: Correo; faltantes: DatoReserva[]; /** REQ-11370: el cliente dejó comentarios que no pasaron el filtro. */ comentariosOmitidos?: boolean }

/**
 * REQ-11255: arma la solicitud. null si el proveedor no tiene a quién escribir, si faltan los enlaces,
 * o si el texto trae montos, netos, comisiones o cuentas.
 */
// REQ-11349: un cambio de fecha pedido por el viajero sale como solicitud nueva (enlaces nuevos), en el mismo hilo y diciendo
// cuál era la fecha anterior: la reserva original sigue en pie hasta que confirmen la nueva.
const CAMBIO = {
  es: { asunto: "Cambio de fecha", usted: (f: string) => `El viajero pide cambiar la fecha de esta reserva (fecha anterior: ${f}). La reserva original sigue en pie mientras nos confirman la nueva fecha.`,
    tu: (f: string) => `El viajero pide cambiar la fecha de esta reserva (fecha anterior: ${f}). La reserva original sigue en pie mientras nos confirmas la nueva fecha.` },
  en: { asunto: "Date change", usted: (f: string) => `The traveler asks to change the date of this booking (previous date: ${f}). The original booking stands until you confirm the new date.` },
} as const;

export function armarSolicitud(p: { config: ConfigReserva; datos: DatosSolicitud; corteAt: string; enlaces: Enlaces; inReplyTo?: string; cambioDesde?: string /* REQ-11349 */ }): Solicitud | null {
  const { config: c, datos: d } = p;
  const base0 = textos(c.idioma, c.trato);
  const t = p.cambioDesde ? { ...base0, asunto: CAMBIO[c.idioma].asunto,
    intro: `${c.idioma === "en" ? CAMBIO.en.usted(p.cambioDesde) : c.trato === "tu" ? CAMBIO.es.tu(p.cambioDesde) : CAMBIO.es.usted(p.cambioDesde)}\n\n${base0.intro}` } : base0;
  const { para, cc } = destinatariosReserva(c, d.personas);
  if (!para.length || !p.enlaces.confirmar.trim() || !p.enlaces.rechazar.trim() || !d.viaje.trim()) return null;
  const folio = folioReserva(d.ref);
  // REQ-11370: los comentarios del cliente solo salen si pasan el filtro de dinero y el de seguimiento; si no, se omiten
  // (no frenan la solicitud) y el aviso al PO lo dice.
  const com = (d.comentarios ?? "").trim();
  const comentarios = com && !traeDatosDeDinero(com) && !bloqueosSolicitud(com, []).length ? com : null;
  const faltantes = c.datosObligatorios.filter((k) => !(d.datos[k] ?? "").trim());
  const lineas = [
    `${t.folio}: ${folio}`,
    `${t.viaje}: ${d.viaje.trim()}`,
    `${t.fecha}: ${d.fecha}`,
    d.hora ? `${t.hora}: ${d.hora}` : "",
    `${t.personas}: ${d.personas}`,
    ...lineasDesglose(t, d), // REQ-11370
    d.opcion?.trim() ? `${t.opcion}: ${d.opcion.trim()}` : "",
    d.puntoEncuentro ? `${t.punto}: ${d.puntoEncuentro}` : "",
    ...c.datosObligatorios.map((k) => `${ETIQUETAS[k][c.idioma]}: ${(d.datos[k] ?? "").trim() || t.pendiente}`),
    comentarios ? `${t.comentarios}: ${comentarios}` : "", // REQ-11370
  ].filter(Boolean);
  const cuerpo = [
    saludoDe(c), "", t.intro, "", ...lineas, "",
    `${t.plazo} ${horaProveedor(p.corteAt, c.zonaHoraria)}.`, "",
    ...(d.pide?.cancelacion ? [t.pideCancelacion, ...(d.pide.sinCompras ? [t.pideSinCompras] : []), ""] : []), ...(d.pide?.emergencia ? [t.pideEmergencia, ""] : []),
    t.confirmar, p.enlaces.confirmar, "", t.rechazar, p.enlaces.rechazar, "", t.nota, "", t.cierre,
  ].join("\n");
  const asunto = `[${folio}] ${t.asunto} · ${d.viaje.trim()}`;
  if (traeDatosDeDinero(`${asunto}\n${cuerpo}`)) return null;
  const firma = firmaSeguimiento(c.proveedorId, c.idioma); // REQ-11290
  const delViajero = [...Object.values(d.datos).filter((v): v is string => typeof v === "string"), d.puntoEncuentro ?? "", d.opcion ?? "", comentarios ?? "", p.enlaces.confirmar, p.enlaces.rechazar, folio];
  if (bloqueosSolicitud(`${asunto}\n${cuerpo}\n${firma}`, delViajero).length) return null;
  const base = armarCorreo({ para, asunto, cuerpo, idioma: c.idioma, inReplyTo: p.inReplyTo, firma });
  if (!base) return null;
  const copias = [...base.cc, ...cc.filter((x) => !base.cc.includes(x))];
  return { correo: { ...base, cc: copias, idempotencyKey: `reserva-${folio}-${c.proveedorId}${p.cambioDesde ? `-cambio-${d.fecha}` : ""}` }, faltantes, comentariosOmitidos: !!com && !comentarios }; // REQ-11349: otra llave en un cambio de fecha
}

// REQ-11370: «Adultos: 2», «Menores: 1 (edades: 7)», «Infantes: 1»; sin desglose, nada (el total ya va en «Personas»).
function lineasDesglose(t: typeof ES_USTED, d: DatosSolicitud): string[] {
  const x = d.desglose;
  if (!x) return [];
  return [
    `${t.adultos}: ${x.adultos}`,
    x.menores ? `${t.menores}: ${x.menores}${x.edades.length ? ` (${t.edades}: ${x.edades.join(", ")})` : ""}` : "",
    x.infantes ? `${t.infantes}: ${x.infantes}` : "",
  ].filter(Boolean);
}
