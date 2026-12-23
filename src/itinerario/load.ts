/**
 * I/O · REQ-12279: junta lo comprado por el correo del folio (solicitudes y free tours) y lo lee en vivo de D1 en cada
 * visita: lo que cambie (estado, fecha, hora, opción, punto de encuentro, mensaje del guía) sale al abrirlo.
 */
import { fichaDeSolicitud, reservasDe, solicitudesConfirmadasDe } from "@/acompanamiento/deps";
import { conversacionDeps } from "@/agente/conversacion-deps";
import { conversacionPermitida, paraViajero, pidePago } from "@/agente/lib/conversacion";
import type { DetalleLang } from "@/acompanamiento/lib/detalle";
import { loadTourFicha, tourFichaDeps } from "@/ficha/source-tour";
import { idiomaCompra } from "@/i18n/lib/locales";
import { getPrisma } from "@/lib/prisma";
import { estadoDeSolicitud } from "./lib/link";
import { itinerario, type Dia, type Pieza } from "./lib/view";

/** Estados de una compra (lo cotizado o solo preguntado no es parte del viaje). */
const COMPRADO = ["held", "holding", "paid", "confirmed", "needs_attention", "cancel_refund_pending", "cancelled", "canceled", "refunded"];

export interface Itinerario { nombre: string; lang: DetalleLang; al: string; dias: Dia[] }

// REQ-12279
export async function cargarItinerario(ref: string, env: Record<string, string | undefined>, now: Date): Promise<Itinerario | null> {
  const prisma = getPrisma();
  const base = await prisma.tripRequest.findUnique({ where: { ref }, select: { email: true, firstName: true, language: true } });
  if (!base) return null;
  const lang = idiomaCompra(base.language) as DetalleLang;
  const desde = new Date(now.getTime() - 7 * 24 * 3600_000).toISOString().slice(0, 10);
  const reqs = await prisma.tripRequest.findMany({ where: { email: base.email, status: { in: COMPRADO } }, orderBy: { date: "asc" }, take: 60 });
  const vigentes = reqs.filter((r) => (r.endDate || r.date) >= desde);
  const [octo, solicitudes] = await Promise.all([reservasDe(vigentes.map((r) => r.id)), solicitudesConfirmadasDe(vigentes.map((r) => r.ref))]);
  const piezas: Pieza[] = await Promise.all(vigentes.map(async (r) => {
    const ficha = await fichaDeSolicitud(r.tripId, lang).catch(() => null);
    const estado = estadoDeSolicitud(r.status, octo.get(r.id)?.status ?? (solicitudes.has(r.ref) ? "CONFIRMED" : undefined));
    return { ref: r.ref, titulo: r.tripTitle, opcion: r.optionName, fecha: r.date, fechaFin: r.endDate && r.endDate !== r.date ? r.endDate : null,
      hora: r.time || null, estado, hotel: r.hotel || null, proveedor: ficha?.providerId ?? null, operador: null, ficha, avisos: [] };
  }));
  const libres = await prisma.freetourBooking.findMany({ where: { email: base.email, eventDate: { gte: desde } }, take: 40 });
  for (const b of libres) {
    const tour = b.tourExternalId
      ? await prisma.tour.findUnique({ where: { providerId_externalId: { providerId: "freetour", externalId: b.tourExternalId } }, select: { slug: true, providerTitle: true } }).catch(() => null)
      : null;
    const load = tour?.slug ? (await loadTourFicha(await tourFichaDeps(), tour.slug, lang, { freetour: true }).catch(() => null))?.load : null;
    let avisos: string[] = [];
    if (conversacionPermitida(b.refNumber)) {
      const ms = await conversacionDeps(env).mensajes(b.refNumber).catch(() => []);
      avisos = ms.filter((m) => !m.isOwn && !pidePago(m.message)).map((m) => paraViajero(m.message)).filter(Boolean);
    }
    piezas.push({ ref: b.refNumber, titulo: load?.ok ? load.ficha.title : "Free tour", opcion: null, fecha: b.eventDate!.slice(0, 10), fechaFin: null,
      hora: b.eventDate!.slice(11, 16) || null, estado: b.status === "active" ? "confirmada" : "cancelada", hotel: null, proveedor: "freetour",
      operador: tour?.providerTitle ?? null, ficha: load?.ok ? load.ficha : null, avisos });
  }
  return { nombre: base.firstName, lang, al: now.toISOString().slice(0, 10), dias: itinerario(piezas, lang) };
}
