// Puro · REQ-11264 (plan REQ-11153, gate A firmado): la página mínima del proveedor (HTML del servidor, sin JS).
// «Confirmo» exige número de confirmación, nombre de quien confirma y fecha, hora y personas (precargadas de la solicitud).
// Sin Intl sin idioma fijo ni Date.now(): la hora del corte llega ya formateada.
import { z } from "zod";
import type { Accion } from "./token";
import type { Confirmacion, Pedido } from "./estado";
import type { Pide } from "./solicitud";

export type Idioma = "es" | "en";

const T = {
  es: {
    titulo: "Solicitud de reserva", folio: "Folio", servicio: "Servicio", fecha: "Fecha", hora: "Hora", personas: "Personas", plazo: "Responder antes del",
    numero: "Número de confirmación (obligatorio)", nombre: "Nombre de quien confirma", punto: "Punto de encuentro (opcional)", nota: "Nota (opcional)",
    precio: "El precio de la solicitud se mantiene (sin cargos ni suplementos nuevos)", notaAviso: "Si escribe una nota o el precio cambia, revisamos con el viajero antes de cobrar.", // REQ-11375
    cancelacion: "Importe de cancelación y partes no reembolsables, desde cuándo (obligatorio)", emergencia: "Teléfono de emergencias 24 h para el viajero, con código de país (obligatorio)", // REQ-11871 REQ-11872
    confirmo: "Confirmo la reserva", rechazo: "No hay lugar", motivo: "Motivo (opcional)",
    hecho: { confirmada: "Gracias: la reserva quedó confirmada.", revision: "Gracias: recibimos su confirmación y la revisamos con el viajero antes de cerrarla.", rechazada: "Gracias por avisarnos: registramos que no hay lugar." },
    invalido: { formato: "Este enlace no es válido.", firma: "Este enlace no es válido.", vencido: "Este enlace venció. Respondan el correo, por favor.", usado: "Este enlace ya se usó o la solicitud ya se cerró. Si algo cambió, respondan el correo.",
      // REQ-11348: el viajero canceló o cambió la fecha: el enlace ya no está vigente y no confirma nada.
      cancelada: "Esta solicitud ya no está vigente: el viajero la canceló o pidió otra fecha. No hace falta confirmarla. Si ya la habían reservado, respondan el correo, por favor." },
    faltan: "Falta:",
  },
  en: {
    titulo: "Booking request", folio: "Reference", servicio: "Service", fecha: "Date", hora: "Time", personas: "Travelers", plazo: "Reply before",
    numero: "Confirmation number (required)", nombre: "Name of the person confirming", punto: "Meeting point (optional)", nota: "Note (optional)",
    precio: "The price of this request stays the same (no new charges or supplements)", notaAviso: "If you add a note or the price changes, we'll check with the traveler before charging.", // REQ-11375
    cancelacion: "Cancellation charge and non-refundable parts, from when (required)", emergencia: "24 h emergency phone for the traveler, with country code (required)",
    confirmo: "I confirm the booking", rechazo: "No availability", motivo: "Reason (optional)",
    hecho: { confirmada: "Thank you: the booking is confirmed.", revision: "Thank you: we received your confirmation and will review it with the traveler before closing it.", rechazada: "Thank you for letting us know: no availability recorded." },
    invalido: { formato: "This link is not valid.", firma: "This link is not valid.", vencido: "This link has expired. Please reply to the email.", usado: "This link was already used or the request is closed. If anything changed, please reply to the email.",
      cancelada: "This request is no longer valid: the traveler cancelled it or asked for another date. There is no need to confirm it. If you had already booked it, please reply to the email." },
    faltan: "Missing:",
  },
} as const;

// REQ-11264: todo lo que va al HTML pasa por aquí.
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const marco = (idioma: Idioma, cuerpo: string) => `<!DOCTYPE html><html lang="${idioma}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Travel Puzzle · ${esc(T[idioma].titulo)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:16px;color:#1d2433;line-height:1.45}h1{font-size:1.3rem}dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px}dt{font-weight:600}label{display:block;margin-top:12px;font-weight:600}input,textarea{width:100%;box-sizing:border-box;min-height:48px;padding:10px;font-size:1rem;border:1px solid #b9c0cc;border-radius:8px}button{margin-top:16px;width:100%;min-height:48px;padding:12px;font-size:1rem;border:0;border-radius:8px;background:#0b5c55;color:#fff}.no{background:#8a1c1c}.err{color:#8a1c1c}label.check{display:flex;gap:8px;align-items:flex-start;font-weight:600}label.check input{width:auto;min-height:0;margin-top:4px}.ayuda{font-size:.9rem;color:#5b6475;margin:6px 0 0}</style></head><body>${cuerpo}</body></html>`;

export interface Resumen { folio: string; viaje: string; pedido: Pedido; corte: string; pide?: Pide }

/** REQ-11264: GET → resumen y formulario según la acción del enlace. */
export function paginaFormulario(p: { idioma: Idioma; accion: Accion; resumen: Resumen; errores?: string[]; valores?: Record<string, string> }): string {
  const t = T[p.idioma];
  const r = p.resumen;
  const v = (k: string, def = "") => esc(p.valores?.[k] ?? def);
  const datos = `<dl><dt>${t.folio}</dt><dd>${esc(r.folio)}</dd><dt>${t.servicio}</dt><dd>${esc(r.viaje)}</dd><dt>${t.fecha}</dt><dd>${esc(r.pedido.fecha)}</dd>${r.pedido.hora ? `<dt>${t.hora}</dt><dd>${esc(r.pedido.hora)}</dd>` : ""}<dt>${t.personas}</dt><dd>${esc(r.pedido.personas)}</dd><dt>${t.plazo}</dt><dd>${esc(r.corte)}</dd></dl>`;
  const errores = p.errores?.length ? `<p class="err" role="alert">${t.faltan} ${p.errores.map(esc).join(", ")}</p>` : "";
  const form = p.accion === "confirmar"
    ? `<form method="post"><label>${t.numero}<input name="numero" required maxlength="100" value="${v("numero")}"></label><label>${t.nombre}<input name="nombre" required maxlength="120" value="${v("nombre")}"></label><label>${t.fecha}<input name="fecha" type="date" required value="${v("fecha", r.pedido.fecha)}"></label><label>${t.hora}<input name="hora" type="time" value="${v("hora", r.pedido.hora ?? "")}"></label><label>${t.personas}<input name="personas" type="number" min="1" required value="${v("personas", String(r.pedido.personas))}"></label><label>${t.punto}<input name="punto" maxlength="200" value="${v("punto", r.pedido.puntoEncuentro ?? "")}"></label>${r.pide?.cancelacion ? `<label>${t.cancelacion}<textarea name="cancelacion" required maxlength="1000">${v("cancelacion")}</textarea></label>` : ""}${r.pide?.emergencia ? `<label>${t.emergencia}<input name="emergencia" type="tel" required maxlength="24" placeholder="+57 300 000 0000" value="${v("emergencia")}"></label>` : ""}<label>${t.nota}<textarea name="nota" maxlength="1000">${v("nota")}</textarea></label><label class="check"><input type="checkbox" name="precio" value="si"${p.valores?.precio ? " checked" : ""}> ${esc(t.precio)}</label><p class="ayuda">${esc(t.notaAviso)}</p><button type="submit">${t.confirmo}</button></form>`
    : `<form method="post"><label>${t.nombre}<input name="nombre" maxlength="120" value="${v("nombre")}"></label><label>${t.motivo}<textarea name="nota" maxlength="1000">${v("nota")}</textarea></label><button type="submit" class="no">${t.rechazo}</button></form>`;
  return marco(p.idioma, `<h1>${t.titulo}</h1>${datos}${errores}${form}`);
}

// REQ-11264
export const paginaHecho = (idioma: Idioma, estado: "confirmada" | "revision" | "rechazada") => marco(idioma, `<h1>${T[idioma].titulo}</h1><p>${esc(T[idioma].hecho[estado])}</p>`);
// REQ-11264
export const paginaInvalida = (idioma: Idioma, motivo: "formato" | "firma" | "vencido" | "usado" | "cancelada") => marco(idioma, `<h1>${T[idioma].titulo}</h1><p>${esc(T[idioma].invalido[motivo])}</p>`);

const txt = (max: number) => z.string().trim().max(max);
const FormConfirmo = z.object({
  numero: txt(100).min(1, "numero"),
  nombre: txt(120).min(1, "nombre"),
  fecha: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "fecha"),
  hora: txt(5).regex(/^(\d{1,2}:\d{2})?$/, "hora").default(""),
  personas: z.coerce.number({ message: "personas" }).int("personas").min(1, "personas").max(999, "personas"),
  punto: txt(200).default(""),
  nota: txt(1000).default(""),
  precio: z.string().optional(), // REQ-11375
  cancelacion: txt(1000).default(""), // REQ-11871
  emergencia: txt(24).default(""), // REQ-11872
});
const ETIQUETA: Record<string, { es: string; en: string }> = {
  numero: { es: "número de confirmación", en: "confirmation number" }, nombre: { es: "nombre", en: "name" },
  fecha: { es: "fecha", en: "date" }, hora: { es: "hora", en: "time" }, personas: { es: "personas", en: "travelers" },
  cancelacion: { es: "importe de cancelación", en: "cancellation charge" }, emergencia: { es: "teléfono de emergencias con código de país", en: "emergency phone with country code" },
};

/** REQ-11264: lee el formulario «Confirmo». Sin número, nombre, fecha o personas válidas no confirma (devuelve qué falta). */
// REQ-11375: `precioSeMantiene` solo con la casilla marcada; sin ella, la confirmación va a revisión (nunca se cobra sola).
export function leerConfirmo(form: Record<string, string>, idioma: Idioma, pide: Pide = {}): { ok: true; confirmacion: Confirmacion; nota: string; precioSeMantiene: boolean; cancelacion?: string; emergencia?: string } | { ok: false; errores: string[] } {
  const r = FormConfirmo.safeParse(form);
  if (!r.success) {
    const campos = [...new Set(r.error.issues.map((i) => String(i.path[0] ?? "")))];
    return { ok: false, errores: campos.map((c) => ETIQUETA[c]?.[idioma] ?? c) };
  }
  const d = r.data;
  const telefono = d.emergencia.replace(/[^\d+ ]/g, "").replace(/ +/g, " ").trim();
  const faltan = [...(pide.cancelacion && !d.cancelacion ? ["cancelacion"] : []), ...(pide.emergencia && !/^\+\d[\d ]{6,20}$/.test(telefono) ? ["emergencia"] : [])];
  if (faltan.length) return { ok: false, errores: faltan.map((c) => ETIQUETA[c][idioma]) };
  return { ok: true, ...(pide.cancelacion && { cancelacion: d.cancelacion }), ...(pide.emergencia && { emergencia: telefono }), nota: d.nota, precioSeMantiene: d.precio === "si" || d.precio === "on", confirmacion: { numeroConfirmacion: d.numero, confirmadoPor: d.nombre, fecha: d.fecha, hora: d.hora || null, personas: d.personas, puntoEncuentro: d.punto || null } };
}

// REQ-11264: «No hay lugar» (nombre y motivo opcionales).
export const leerRechazo = (form: Record<string, string>) => ({ nombre: (form.nombre ?? "").trim().slice(0, 120), nota: (form.nota ?? "").trim().slice(0, 1000) });
