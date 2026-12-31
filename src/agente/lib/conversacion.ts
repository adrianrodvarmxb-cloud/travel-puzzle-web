// Puro · REQ-12275…REQ-12277 (PO 23-12-2026: «sí, constrúyelo»): contacto viajero-guía por la conversación de la reserva
// (Partners API v2.2). Mila es el puente.
import { ventanaPuente } from "./puente-proveedor";
import { durationMinutes } from "@/booking/lib/schedule";
import { hasLink } from "@/booking/lib/provider-message";

/** REQ-12448: abierta a todas las reservas (PO 30-12-2026). En true vuelve a quedar solo el tour de prueba 6782 (REQ-12275). */
export const CONVERSACION_SOLO_PRUEBA = false;

const REF = /^\d{1,8}-\d{6,}-\d{1,6}$/;
export function conversacionPermitida(ref: string, soloPrueba: boolean = CONVERSACION_SOLO_PRUEBA): boolean {
  return REF.test(ref) && (!soloPrueba || ref.startsWith("6782-"));
}

export function salidaFin(eventUtcDate: string | null, duration: string | null | undefined): { salida: Date; fin: Date } | null {
  const salida = new Date(`${(eventUtcDate ?? "").replace(" ", "T")}Z`);
  return Number.isNaN(salida.getTime()) ? null : { salida, fin: new Date(salida.getTime() + durationMinutes(duration) * 60_000) };
}

export function enVentana(b: { eventUtcDate: string | null }, duration: string | null | undefined, ahora: Date): boolean {
  const t = salidaFin(b.eventUtcDate, duration);
  return !!t && ventanaPuente(t.salida, t.fin, ahora);
}

export const marcaMensaje = (id: number) => `msg:${id}`;
export function mensajesNuevos<M extends { id: number; isOwn: number; createdAt: number }>(mensajes: M[], enviados: Set<string>, ref: string): M[] {
  return mensajes.filter((m) => !m.isOwn && !enviados.has(`${ref}|${marcaMensaje(m.id)}`)).sort((a, b) => a.createdAt - b.createdAt);
}

/** Al viajero nunca se le nombra la plataforma; el número del guía sí le llega. */
export function paraViajero(texto: string): string {
  return texto.replace(/\S*freetour\.com\/\S*/gi, "").replace(/freetour(\.com)?/gi, "Travel Puzzle").replace(/[ \t]+$/gm, "").trim();
}

const PAGO = /\b(clabe|iban|paypal|zelle|western union|bizum|transferencia|dep[oó]sito|cuenta bancaria|bank account|tarjeta de cr[eé]dito|card number)\b/i;
export const pidePago = (texto: string) => PAGO.test(texto);

const CITA = /^(>|(El|On) .*<|On .+wrote:|El .+escribió:|Le .+a écrit|Am .+schrieb|Il .+ha scritto|Em .+escreveu|(De|From):\s|-{2,}\s*(Original|Mensaje)|--\s*$|Enviado desde|Sent from)/i;
const ENLACE = /\b(https?:\/\/|www\.)\S+|\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|mx|es|io|co|me|app|link|ly)\b\S*/gi;
/** REQ-12276: la API rechaza mensajes con enlaces. */
export const sinEnlaces = (texto: string) => texto.replace(ENLACE, "")
  // «voy.de» o «@hotmail.fr» la API los toma por enlace: se separan en vez de perder el mensaje.
  .replace(/\S+/g, (p) => (hasLink(p) ? p.replace(/\./g, ". ") : p)).trim().slice(0, 5000);
/** REQ-12277: lo que escribió el viajero, sin la cita, la firma ni enlaces (la API los rechaza). */
export function respuestaSinCita(texto: string): string {
  const lineas = texto.split(/\r?\n/);
  const corte = lineas.findIndex((l) => CITA.test(l.trim()));
  return sinEnlaces((corte < 0 ? lineas : lineas.slice(0, corte)).join("\n"));
}

/** REQ-12275: el mismo aviso por correo, cuando WhatsApp no puede entregarlo. Responderlo vuelve al guía (REQ-12277). */
export function correoDelGuia(p: { ref: string; nombre: string; texto: string }): { subject: string; text: string; html: string } {
  const text = `Hola ${p.nombre}:\n\nTu guía escribió sobre tu reserva ${p.ref}:\n\n${p.texto}\n\nPara contestarle, responde este correo.`;
  return { subject: `Mensaje de tu guía · reserva ${p.ref}`, text, html: "" };
}
