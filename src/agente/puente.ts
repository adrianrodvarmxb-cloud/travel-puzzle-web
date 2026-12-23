// REQ-3432, plan REQ-10864: a dónde reenvía Mila el mensaje del cliente a su proveedor (WhatsApp o correo), solo para el
// titular verificado, con la reserva pagada y dentro de la ventana del tour. Orquesta; las reglas viven en lib/.
import { verificarTitular, mismoTelefono, type SolicitudCliente } from "./lib/cliente";
import { conversacionPermitida, salidaFin, sinEnlaces } from "./lib/conversacion";
import { correoPuente, decidirContacto, salidaYFin, ventanaPuente, PUENTE_PROVEEDOR_ON, type DecisionPuente } from "./lib/puente-proveedor";
import { zonaDeDestino } from "@/acompanamiento/lib/zona";
import { proveedorDeAgencia, proveedorDeTour } from "@/proveedores/lib/publicacion";
import { CONFIG_RESERVA_INICIAL } from "@/reservas-proveedor/lib/config-inicial";

export interface PuenteDeps {
  solicitudes(folio: string): Promise<SolicitudCliente[]>;
  tour(id: string): Promise<{ providerId: string; providerPhone: string | null; durationMinutes: number | null; pais: string | null; ciudad: string | null } | null>;
  trip(id: string): Promise<{ agencyId: string | null } | null>;
  /** REQ-12276: reserva de free tour por su número, para mandar el mensaje a su conversación. */
  reservaFreetour?(ref: string): Promise<{ email: string; phone: string | null; status: string; eventUtcDate: string | null } | null>;
  ahora: Date;
  encendido?: boolean;
  permisoFreetour?: boolean;
}
export type RespuestaPuente = { ok: false; pide: "folio_y_correo" } | { ok: false; motivo: "sin_reserva" } | (DecisionPuente & { folio: string });

// REQ-12276: titular por su WhatsApp o su correo; la reserva activa y dentro de la ventana del tour.
async function porConversacion(q: { telefono?: string; correo?: string }, folio: string, d: PuenteDeps): Promise<RespuestaPuente> {
  const r = await d.reservaFreetour!(folio);
  const titular = r && ((q.correo && r.email.toLowerCase() === q.correo.trim().toLowerCase()) || (q.telefono && r.phone && mismoTelefono(q.telefono, r.phone)));
  if (!r || !titular) return { ok: false, pide: "folio_y_correo" };
  if (r.status !== "active") return { ok: false, motivo: "no_confirmada", folio };
  const t = salidaFin(r.eventUtcDate, null);
  if (!t || !ventanaPuente(t.salida, t.fin, d.ahora)) return { ok: false, motivo: "fuera_de_ventana", folio };
  return { ok: true, contacto: { canal: "conversacion" }, fin: t.fin.getTime(), hasta: t.fin.getTime() + 6 * 3_600_000, folio };
}

// REQ-10864
export async function contactoPuente(q: { folio: string; telefono?: string; correo?: string }, d: PuenteDeps): Promise<RespuestaPuente> {
  const folio = q.folio.trim().toUpperCase();
  if (d.reservaFreetour && (d.encendido ?? PUENTE_PROVEEDOR_ON) && conversacionPermitida(folio)) return porConversacion(q, folio, d);
  const candidatas = await d.solicitudes(folio);
  const v = verificarTitular({ ...q, folio }, candidatas);
  if (!v.ok) return v;
  const s = candidatas.find((x) => v.ids.includes(x.id) && x.ref.toUpperCase() === folio);
  if (!s?.tripId) return { ok: false, motivo: "sin_reserva" };
  const tour = await d.tour(s.tripId);
  const proveedorId = tour ? (proveedorDeTour(tour.providerId)?.id ?? tour.providerId) : proveedorDeAgencia((await d.trip(s.tripId))?.agencyId)?.id;
  if (!proveedorId) return { ok: false, motivo: "sin_contacto", folio };
  const zona = tour ? zonaDeDestino(tour.pais, tour.ciudad) : (CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === proveedorId)?.zonaHoraria ?? null);
  const t = salidaYFin({ fecha: s.date, hora: s.time, fechaFin: s.endDate, zona, duracionMin: tour?.durationMinutes });
  if (!t) return { ok: false, motivo: "fuera_de_ventana", folio };
  const r = decidirContacto({ status: s.status, ...t, proveedorId, providerPhone: tour?.providerPhone }, d.ahora, { encendido: d.encendido, permisoFreetour: d.permisoFreetour });
  return { ...r, folio };
}

// REQ-10864 (G3, firmado 18-12-2026: «Opción A y le avisa al cliente por WhatsApp»): sin WhatsApp del proveedor, Mila le
// escribe por correo desde comercial@ (con copia a Adri y Claudia); a Mila le toca avisarle al cliente por WhatsApp.
export async function enviarCorreoPuente(q: { folio: string; telefono?: string; correo?: string; nombre: string; texto: string; lang: string },
  d: PuenteDeps & { enviar(c: { to: string[]; subject: string; text: string; html: string }): Promise<unknown>; conversar?(ref: string, texto: string): Promise<unknown> }): Promise<RespuestaPuente | { ok: false; motivo: "usa_whatsapp"; folio: string } | { ok: true; enviado: "correo" | "conversacion"; folio: string; fin: number; hasta: number }> {
  const r = await contactoPuente(q, d);
  if (!r.ok) return r;
  // REQ-12276
  if (r.contacto.canal === "conversacion") {
    const texto = sinEnlaces(q.texto);
    if (!texto || !d.conversar) return { ok: false, motivo: "sin_contacto", folio: r.folio };
    await d.conversar(r.folio, texto);
    return { ok: true, enviado: "conversacion", folio: r.folio, fin: r.fin, hasta: r.hasta };
  }
  if (r.contacto.canal !== "correo") return { ok: false, motivo: "usa_whatsapp", folio: r.folio };
  const c = correoPuente({ folio: r.folio, nombre: q.nombre, texto: q.texto, lang: q.lang });
  await d.enviar({ to: [r.contacto.correo], subject: c.subject, text: c.text, html: "" });
  return { ok: true, enviado: "correo", folio: r.folio, fin: r.fin, hasta: r.hasta };
}
