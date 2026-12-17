/**
 * REQ-11362 (frente #1206; auditoría con API, «Cambios del proveedor»; referente 24): vigilancia diaria de las
 * reservas de Tangol confirmadas de los próximos 14 días con `GetBookingDetails` (solo lectura). Si Tangol la marca
 * cancelada o cambió la fecha, se avisa al PO y al cliente. Puro: decide si hay cambio, arma el aviso al PO y el
 * correo al cliente. Nada de aquí cancela, cobra ni reembolsa: eso lo decide el equipo (REQ-11213).
 */
import { botonMila, esc, renderShell, UI } from "@/notifications/lib/email-layout"; // REQ-11178
import { BRAND as B } from "@/notifications/lib/brand";
import { fechaLarga } from "@/tangol/lib/voucher";

export const DIAS_VIGILANCIA = 14;

export interface ReservaVigilada {
  ref: string;
  /** AAAA-MM-DD reservada. */
  fecha: string;
  confirmacion: string | null;
}

export interface DetalleRemoto {
  status: "confirmed" | "canceled" | "unknown";
  travelDate: string | null;
}

export type Cambio = { tipo: "cancelada" } | { tipo: "fecha"; nueva: string };

/** Una vez al día: la vuelta del cron de las 14:00 UTC (8:00 en CDMX). */
// REQ-11362
export function esHoraDeVigilancia(now: Date): boolean {
  return now.getUTCHours() === 14 && now.getUTCMinutes() < 5;
}

/** ¿La reserva cae entre hoy y los próximos 14 días? */
// REQ-11362
export function enVentanaDeVigilancia(fecha: string, now: Date): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha.trim());
  if (!m) return false;
  const d = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const hoy = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return d >= hoy && d <= hoy + DIAS_VIGILANCIA * 86_400_000;
}

/** Cambio que reporta Tangol; null si sigue igual o la respuesta no se entiende (nunca se adivina). */
// REQ-11362
export function cambioDeReserva(local: ReservaVigilada, remoto: DetalleRemoto): Cambio | null {
  if (remoto.status === "canceled") return { tipo: "cancelada" };
  if (remoto.status !== "confirmed") return null;
  const nueva = /^(\d{4}-\d{2}-\d{2})/.exec((remoto.travelDate ?? "").trim())?.[1] ?? null;
  if (nueva && nueva !== local.fecha.trim().slice(0, 10)) return { tipo: "fecha", nueva };
  return null;
}

/** Clave para avisar una sola vez del mismo cambio. */
// REQ-11362
export const claveCambio = (c: Cambio) => (c.tipo === "cancelada" ? "viaje_vigilancia_cancelada" : `viaje_vigilancia_fecha_${c.nueva}`);

/** Aviso interno al PO. */
// REQ-11362
export function avisoCambioPO(r: ReservaVigilada & { tourTitle: string }, c: Cambio, adminUrl: string): { subject: string; text: string } {
  const que = c.tipo === "cancelada" ? "Tangol la marca CANCELADA" : `Tangol cambió la fecha: ${r.fecha} → ${c.nueva}`;
  const subject = `Cambio del proveedor ${r.ref} · ${que}`;
  const text = [
    `Folio: ${r.ref}`, `Tour: ${r.tourTitle}`, `Confirmación de Tangol: ${r.confirmacion ?? "—"}`, `Fecha reservada: ${r.fecha}`, `Qué cambió: ${que}`, "",
    "Al cliente ya le llegó un correo de aviso. Falta decidir con él otra fecha o la devolución según la política (nada se reembolsa solo).", "",
    `Panel: ${adminUrl}`,
  ].join("\n");
  return { subject, text };
}

const T = {
  es: {
    subject: (r: string) => `Travel Puzzle / Cambio en tu reserva · ${r}`,
    hero: { cancelada: "El operador canceló tu tour", fecha: "El operador cambió la fecha de tu tour" },
    lead: {
      cancelada: (n: string, t: string, f: string) => `Hola ${n}: el operador nos informa que canceló ${t} del ${f}.`,
      fecha: (n: string, t: string, f: string, nueva: string) => `Hola ${n}: el operador nos informa que ${t} pasó del ${f} al ${nueva}.`,
    },
    next: "Nuestro equipo ya lo está revisando y te escribe para ofrecerte otra fecha u otra opción, o gestionar la devolución según la política de tu reserva.",
    // LEGACY (antes de REQ-11178): enlace «Escríbenos por WhatsApp» con «Hola Travel Puzzle, recibí el aviso de cambio…».
    wa: "Escríbenos por WhatsApp", waText: (r: string) => `Hola Travel Puzzle, recibí el aviso de cambio de mi reserva ${r}.`,
    quiero: "recibí el aviso de cambio y quiero ver mis opciones", // REQ-11178
    ref: "Folio", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Te armamos tu viaje" },
  },
  en: {
    subject: (r: string) => `Travel Puzzle / Change to your booking · ${r}`,
    hero: { cancelada: "The operator cancelled your tour", fecha: "The operator changed your tour date" },
    lead: {
      cancelada: (n: string, t: string, f: string) => `Hi ${n}, the operator has informed us that ${t} on ${f} was cancelled.`,
      fecha: (n: string, t: string, f: string, nueva: string) => `Hi ${n}, the operator has informed us that ${t} moved from ${f} to ${nueva}.`,
    },
    next: "Our team is already reviewing it and will write to you to offer another date or option, or to handle the refund under your booking's policy.",
    wa: "Message us on WhatsApp", waText: (r: string) => `Hi Travel Puzzle, I received the change notice for my booking ${r}.`,
    quiero: "I received the change notice and I'd like to see my options", // REQ-11178
    ref: "Reference", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "We build your trip" },
  },
} as const;

/** Correo al cliente con el cambio. */
// REQ-11362
export function correoCambioCliente(r: ReservaVigilada & { tourTitle: string; firstName: string; lang: "es" | "en"; logoUrl: string; whatsapp?: string }, c: Cambio) {
  const t = T[r.lang];
  const f = fechaLarga(r.fecha, r.lang);
  const lead = c.tipo === "cancelada" ? t.lead.cancelada(r.firstName, r.tourTitle, f) : t.lead.fecha(r.firstName, r.tourTitle, f, fechaLarga(c.nueva, r.lang));
  const subject = t.subject(r.ref);
  // REQ-11178 REQ-11389: el botón verde de Mila con el folio en lugar del enlace suelto.
  const mila = botonMila({ whatsapp: r.whatsapp, lang: r.lang, folio: r.ref, viaje: r.tourTitle, quiero: t.quiero });
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${UI.N9}">${esc(t.hero[c.tipo])}</h1>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:12px 0 0">${esc(t.next)}</p>
<p style="font-size:13px;color:${B.muted};margin:12px 0 0">${esc(t.ref)}: ${esc(r.ref)}</p>
</td></tr>
${mila.html}`;
  const html = renderShell({ lang: r.lang, subject, preheader: lead, logoUrl: r.logoUrl, labels: t.labels, body });
  const text = [subject, "", lead, "", t.next, "", `${t.ref}: ${r.ref}`, ...(mila.text ? ["", mila.text] : [])].join("\n");
  return { subject, html, text };
}
