// REQ-3432, plan REQ-10864: a dónde reenvía Mila el mensaje del cliente a su proveedor (WhatsApp o correo), solo para el
// titular verificado, con la reserva pagada y dentro de la ventana del tour. Orquesta; las reglas viven en lib/.
import { verificarTitular, type SolicitudCliente } from "./lib/cliente";
import { correoPuente, decidirContacto, salidaYFin, type DecisionPuente } from "./lib/puente-proveedor";
import { zonaDeDestino } from "@/acompanamiento/lib/zona";
import { proveedorDeAgencia, proveedorDeTour } from "@/proveedores/lib/publicacion";
import { CONFIG_RESERVA_INICIAL } from "@/reservas-proveedor/lib/config-inicial";

export interface PuenteDeps {
  solicitudes(folio: string): Promise<SolicitudCliente[]>;
  tour(id: string): Promise<{ providerId: string; providerPhone: string | null; durationMinutes: number | null; pais: string | null; ciudad: string | null } | null>;
  trip(id: string): Promise<{ agencyId: string | null } | null>;
  ahora: Date;
  encendido?: boolean;
  permisoFreetour?: boolean;
}
export type RespuestaPuente = { ok: false; pide: "folio_y_correo" } | { ok: false; motivo: "sin_reserva" } | (DecisionPuente & { folio: string });

// REQ-10864
export async function contactoPuente(q: { folio: string; telefono?: string; correo?: string }, d: PuenteDeps): Promise<RespuestaPuente> {
  const folio = q.folio.trim().toUpperCase();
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
  d: PuenteDeps & { enviar(c: { to: string[]; subject: string; text: string; html: string }): Promise<unknown> }): Promise<RespuestaPuente | { ok: false; motivo: "usa_whatsapp"; folio: string } | { ok: true; enviado: "correo"; folio: string; fin: number; hasta: number }> {
  const r = await contactoPuente(q, d);
  if (!r.ok) return r;
  if (r.contacto.canal !== "correo") return { ok: false, motivo: "usa_whatsapp", folio: r.folio };
  const c = correoPuente({ folio: r.folio, nombre: q.nombre, texto: q.texto, lang: q.lang });
  await d.enviar({ to: [r.contacto.correo], subject: c.subject, text: c.text, html: "" });
  return { ok: true, enviado: "correo", folio: r.folio, fin: r.fin, hasta: r.hasta };
}
