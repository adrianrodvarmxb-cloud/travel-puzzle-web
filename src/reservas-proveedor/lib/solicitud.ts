// Puro · REQ-11255 (plan REQ-11153, gate A firmado): el correo de solicitud de reserva al proveedor.
// Folio en el asunto para leer la respuesta en el mismo hilo, datos que pide su convenio, plazo en la hora del
// proveedor y dos enlaces firmados (confirmar / no hay lugar) que llegan ya armados (token.ts).
// Nunca lleva montos de venta, netos, comisiones ni cuentas: si el texto final trae algo así, no sale (null).
import { armarCorreo, type Correo } from "@/proveedores/lib/correo";
import { fechaLocal } from "@/proveedores/lib/horario";
import { destinatariosReserva, type ConfigReserva, type DatoReserva } from "./config";

export interface DatosSolicitud {
  ref: string; // folio del TripRequest
  viaje: string; // nombre del tour o viaje tal como lo conoce el proveedor
  fecha: string; // AAAA-MM-DD
  hora?: string | null; // HH:MM
  personas: number;
  puntoEncuentro?: string | null;
  /** Lo que dio el cliente para cada dato del convenio (sin montos). */
  datos: Partial<Record<DatoReserva, string>>;
}
export interface Enlaces { confirmar: string; rechazar: string }

const ETIQUETAS: Record<DatoReserva, { es: string; en: string }> = {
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

const T = {
  es: {
    asunto: "Solicitud de reserva",
    hola: "Hola, equipo de reservas:",
    intro: "Les pedimos confirmar disponibilidad para esta reserva:",
    folio: "Folio", viaje: "Servicio", fecha: "Fecha", hora: "Hora", personas: "Personas", punto: "Punto de encuentro",
    pendiente: "pendiente: se lo enviamos en cuanto lo tengamos",
    plazo: "Les pedimos responder antes del",
    confirmar: "Confirmo la reserva (pide su número de confirmación y el nombre de quien confirma):",
    rechazar: "No hay lugar:",
    nota: "Los enlaces son de un solo uso y vencen en el plazo. Si algo cambia (hora, punto o personas), respondan este correo sin cambiar el asunto y lo revisamos con el viajero antes de confirmar.",
  },
  en: {
    asunto: "Booking request",
    hola: "Hello reservations team,",
    intro: "Please confirm availability for this booking:",
    folio: "Reference", viaje: "Service", fecha: "Date", hora: "Time", personas: "Travelers", punto: "Meeting point",
    pendiente: "pending: we will send it as soon as we have it",
    plazo: "Please reply before",
    confirmar: "I confirm the booking (asks for your confirmation number and the name of the person confirming):",
    rechazar: "No availability:",
    nota: "Both links can be used only once and expire at the deadline. If anything changes (time, meeting point or travelers), reply to this email keeping the subject and we will check it with the traveler before confirming.",
  },
} as const;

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

export interface Solicitud { correo: Correo; faltantes: DatoReserva[] }

/**
 * REQ-11255: arma la solicitud. null si el proveedor no tiene a quién escribir, si faltan los enlaces,
 * o si el texto trae montos, netos, comisiones o cuentas.
 */
export function armarSolicitud(p: { config: ConfigReserva; datos: DatosSolicitud; corteAt: string; enlaces: Enlaces; inReplyTo?: string }): Solicitud | null {
  const { config: c, datos: d } = p;
  const t = T[c.idioma];
  const { para, cc } = destinatariosReserva(c, d.personas);
  if (!para.length || !p.enlaces.confirmar.trim() || !p.enlaces.rechazar.trim() || !d.viaje.trim()) return null;
  const folio = folioReserva(d.ref);
  const faltantes = c.datosObligatorios.filter((k) => !(d.datos[k] ?? "").trim());
  const lineas = [
    `${t.folio}: ${folio}`,
    `${t.viaje}: ${d.viaje.trim()}`,
    `${t.fecha}: ${d.fecha}`,
    d.hora ? `${t.hora}: ${d.hora}` : "",
    `${t.personas}: ${d.personas}`,
    d.puntoEncuentro ? `${t.punto}: ${d.puntoEncuentro}` : "",
    ...c.datosObligatorios.map((k) => `${ETIQUETAS[k][c.idioma]}: ${(d.datos[k] ?? "").trim() || t.pendiente}`),
  ].filter(Boolean);
  const cuerpo = [
    t.hola, "", t.intro, "", ...lineas, "",
    `${t.plazo} ${horaProveedor(p.corteAt, c.zonaHoraria)}.`, "",
    t.confirmar, p.enlaces.confirmar, "", t.rechazar, p.enlaces.rechazar, "", t.nota,
  ].join("\n");
  const asunto = `[${folio}] ${t.asunto} · ${d.viaje.trim()}`;
  if (traeDatosDeDinero(`${asunto}\n${cuerpo}`)) return null;
  const base = armarCorreo({ para, asunto, cuerpo, idioma: c.idioma, inReplyTo: p.inReplyTo });
  if (!base) return null;
  const copias = [...base.cc, ...cc.filter((x) => !base.cc.includes(x))];
  return { correo: { ...base, cc: copias, idempotencyKey: `reserva-${folio}-${c.proveedorId}` }, faltantes };
}
