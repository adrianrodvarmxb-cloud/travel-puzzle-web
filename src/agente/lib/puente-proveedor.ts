// Puro · REQ-3432, plan REQ-10864 (v2 firmado por el PO el 18-12-2026): chat puente con el proveedor por WhatsApp a
// través de Mila, para TODOS los proveedores. Aquí solo se decide a dónde reenvía Mila; el teléfono del proveedor nunca
// sale al cliente ni a props públicas (solo a la ruta del agente con su llave).
import { CONFIG_RESERVA_INICIAL } from "@/reservas-proveedor/lib/config-inicial";
import { inicioUtc } from "@/acompanamiento/lib/zona";

/** REQ-10864, REQ-11790: encendido junto con las cláusulas §O de /terminos (OK del PO al fusionar). */
export const PUENTE_PROVEEDOR_ON = true;

const H = 3_600_000;
// REQ-10864 (G1): desde 24 h antes de la salida hasta 6 h después del fin (sin fin conocido, el fin es la salida).
export function ventanaPuente(salida: Date, fin: Date | null, ahora: Date): boolean {
  const t = ahora.getTime();
  return t >= salida.getTime() - 24 * H && t <= (fin ?? salida).getTime() + 6 * H;
}

export type ContactoPuente = { canal: "whatsapp"; telefono: string } | { canal: "correo"; correo: string };
type ConfigContacto = { proveedorId: string; correoReservas?: string | null; emergencia?: { telefono: string; soloVoz?: boolean } | null };
type Opciones = { config?: ConfigContacto[]; permisoFreetour?: boolean; encendido?: boolean };

// REQ-11790: proveedores con API, sin alta en la config de reserva. Tangol: WhatsApp de la firma de Hernán Garriga (expediente §2).
const SIN_ALTA_RESERVA: ConfigContacto[] = [{ proveedorId: "tangol", emergencia: { telefono: "+54 911 6235-9999" } }];

const telefono = (s?: string | null) => { const d = String(s ?? "").replace(/\D/g, ""); return d.length >= 8 ? `+${d}` : null; };

// REQ-10864 (G2, G3, FREETOUR): 1) providerPhone del tour de FREETOUR, solo con su permiso escrito; 2) WhatsApp del alta
// del proveedor; 3) su correo operativo (Mila reenvía por correo y avisa al cliente); 4) null.
export function contactoProveedor(t: { proveedorId: string; providerPhone?: string | null }, o: Opciones = {}): ContactoPuente | null {
  if (t.proveedorId === "freetour") {
    const tel = o.permisoFreetour ? telefono(t.providerPhone) : null;
    return tel ? { canal: "whatsapp", telefono: tel } : null;
  }
  const c = (o.config ?? [...CONFIG_RESERVA_INICIAL, ...SIN_ALTA_RESERVA]).find((x) => x.proveedorId === t.proveedorId);
  const tel = c?.emergencia?.soloVoz ? null : telefono(c?.emergencia?.telefono); // REQ-11864: sin WhatsApp documentado, el puente va por correo
  if (tel) return { canal: "whatsapp", telefono: tel };
  return c?.correoReservas ? { canal: "correo", correo: c.correoReservas } : null;
}

export type DecisionPuente = { ok: true; contacto: ContactoPuente; fin: number; hasta: number } | { ok: false; motivo: "apagado" | "no_confirmada" | "fuera_de_ventana" | "sin_contacto" };

// REQ-10864: solo reservas pagadas y dentro de la ventana; si no, Mila contesta con el recordatorio o pasa a persona.
export function decidirContacto(r: { status: string; salida: Date; fin: Date | null; proveedorId: string; providerPhone?: string | null }, ahora: Date, o: Opciones = {}): DecisionPuente {
  if (!(o.encendido ?? PUENTE_PROVEEDOR_ON)) return { ok: false, motivo: "apagado" };
  if (r.status !== "paid") return { ok: false, motivo: "no_confirmada" };
  if (!ventanaPuente(r.salida, r.fin, ahora)) return { ok: false, motivo: "fuera_de_ventana" };
  const contacto = contactoProveedor(r, o);
  // fin y hasta (ms) para que Mila guarde hasta cuándo reenvía y desde cuándo cuenta el registro de 90 días.
  const fin = (r.fin ?? r.salida).getTime();
  return contacto ? { ok: true, contacto, fin, hasta: fin + 6 * H } : { ok: false, motivo: "sin_contacto" };
}

/**
 * REQ-10864: salida y fin en UTC para la ventana. Con hora y zona, la hora real (`inicioUtc`) y el fin = salida + duración;
 * sin eso, el día completo (00:00 a 23:59 UTC del día de fin): más ancho, nunca deja fuera al cliente el día del tour.
 */
export function salidaYFin(r: { fecha: string; hora?: string | null; fechaFin?: string | null; zona: string | null; duracionMin?: number | null }): { salida: Date; fin: Date | null } | null {
  const ini = inicioUtc(r.fecha, r.hora, r.zona);
  if (ini) {
    const salida = new Date(`${ini.replace(" ", "T")}Z`);
    const fin = r.fechaFin && r.fechaFin !== r.fecha ? new Date(`${r.fechaFin}T23:59:00Z`) : r.duracionMin ? new Date(salida.getTime() + r.duracionMin * 60_000) : null;
    return { salida, fin };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.fecha.trim())) return null;
  return { salida: new Date(`${r.fecha.trim()}T00:00:00Z`), fin: new Date(`${(r.fechaFin ?? r.fecha).trim()}T23:59:00Z`) };
}

const TEL = /\+?\d[\d\s().-]{7,}\d/g;
const sinTelefonos = (t: string, oculto: string) => t.replace(TEL, (m) => (m.replace(/\D/g, "").length >= 8 ? oculto : m));
// REQ-10864 (G3): el correo de Mila al proveedor sin WhatsApp: folio, nombre del viajero y su mensaje, sin teléfonos. La firma,
// la presentación y la copia a Adri y Claudia las pone enviarComoMila (INC-039).
export function correoPuente(p: { folio: string; nombre: string; texto: string; lang: string }): { subject: string; text: string } {
  const en = p.lang === "en";
  const t = sinTelefonos(p.texto.trim(), en ? "[phone hidden]" : "[teléfono oculto]");
  return en
    ? { subject: `Travel Puzzle · Message from your traveler, booking ${p.folio}`, text: `Hello,\n\nYour traveler ${p.nombre || "(no name)"} (booking ${p.folio}) sent you this message through Travel Puzzle:\n\n${t}\n\nPlease reply to this email and I will pass your answer on to the traveler by WhatsApp. Messages in this chat are kept for up to 90 days.` }
    : { subject: `Travel Puzzle · Mensaje de su viajero, reserva ${p.folio}`, text: `Hola:\n\nSu viajero ${p.nombre || "(sin nombre)"} (reserva ${p.folio}) le manda este mensaje por Travel Puzzle:\n\n${t}\n\nPor favor responda a este correo y le paso su respuesta al viajero por WhatsApp. Los mensajes de este chat se guardan hasta 90 días.` };
}
