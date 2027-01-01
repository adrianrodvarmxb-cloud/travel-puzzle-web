/**
 * I/O · REQ-12279: junta lo comprado por el correo del folio (solicitudes y free tours) y lo lee en vivo de D1 en cada
 * visita: lo que cambie (estado, fecha, hora, opción, punto de encuentro, mensaje del guía) sale al abrirlo.
 */
import { fichaDeSolicitud, reservasDe, solicitudesConfirmadasDe } from "@/acompanamiento/deps";
import { conversacionDeps } from "@/agente/conversacion-deps";
import { createCargoRepo } from "@/cart/cargo-repo";
import { leerRefPieza, refDePieza } from "@/cart/lib/ref-pieza";
import { base as dbCarrito } from "@/cart/viaje-deps";
import { normEmail } from "@/accounts/lib/login-link";
import { paraViajero, pidePago } from "@/agente/lib/conversacion";
import type { DetalleLang } from "@/acompanamiento/lib/detalle";
import { loadTripFicha, tripFichaDeps } from "@/ficha/source";
import { loadTourFicha, tourFichaDeps } from "@/ficha/source-tour";
import { idiomaCompra } from "@/i18n/lib/locales";
import { getPrisma } from "@/lib/prisma";
import { cambioDeMarcas } from "./lib/dia";
import { addonsFromNotes } from "@/trips/lib/addon-pick";
import { autorizacionesDe, canceladasPorTitular } from "./compras-carrito";
import { piezasDeCarrito } from "./lib/carrito";
import { estadoDeCerrada, estadoDeFreetour, estadoDeSolicitud } from "./lib/link";
import { itinerario, type Dia, type Pieza } from "./lib/view";

/** Estados de una compra (lo cotizado o solo preguntado no es parte del viaje). */
const COMPRADO = ["held", "holding", "paid", "confirmed", "needs_attention", "cancel_refund_pending", "cancelled", "canceled", "refunded"];

// REQ-12529: la ruta guardada al autorizar (/tours/x o /viajes/pais/x) → su ficha; sin ruta o sin ficha, nada.
async function fichaDeRuta(ruta: string | null, lang: DetalleLang) {
  if (!ruta) return null;
  const slug = ruta.split("/").at(-1)!;
  const r = ruta.startsWith("/viajes/")
    ? await loadTripFicha(await tripFichaDeps(), slug, lang).catch(() => null)
    : await loadTourFicha(await tourFichaDeps(), slug, lang).catch(() => null);
  return r?.load.ok ? r.load.ficha : null;
}

export interface Itinerario { nombre: string; lang: DetalleLang; al: string; dias: Dia[] }

/** REQ-12282: el correo dueño del folio (solicitud o free tour); solo ese correo, con su sesión, abre el itinerario. */
export async function duenoDeFolio(ref: string): Promise<{ email: string; firstName: string; language: string } | null> {
  const prisma = getPrisma();
  const s = await prisma.tripRequest.findUnique({ where: { ref }, select: { email: true, firstName: true, language: true } });
  if (s) return s;
  // REQ-12283: quien solo reservó free tours.
  const f = await prisma.freetourBooking.findUnique({ where: { refNumber: ref }, select: { email: true, firstName: true, purchaseLanguage: true } });
  if (f) return { email: f.email, firstName: f.firstName, language: f.purchaseLanguage ?? "es" };
  // REQ-12495: folio de una pieza del carrito (TPV-…-n).
  const pieza = leerRefPieza(ref);
  const a = pieza ? await createCargoRepo(await dbCarrito()).leer(pieza.folio) : null;
  return a ? { email: a.email, firstName: a.titular?.nombre ?? "", language: a.idioma } : null;
}

export const esDueno = (sesion: string | null | undefined, correo: string): boolean => !!sesion && normEmail(sesion) === normEmail(correo);

// REQ-12279
export async function cargarItinerario(ref: string, env: Record<string, string | undefined>, now: Date): Promise<Itinerario | null> {
  const prisma = getPrisma();
  const base = await duenoDeFolio(ref);
  if (!base) return null;
  const lang = idiomaCompra(base.language) as DetalleLang;
  const desde = new Date(now.getTime() - 7 * 24 * 3600_000).toISOString().slice(0, 10);
  const reqs = await prisma.tripRequest.findMany({ where: { email: base.email }, orderBy: { date: "asc" }, take: 60 });
  const vigentes = reqs.filter((r) => (r.endDate || r.date) >= desde);
  const [octo, solicitudes] = await Promise.all([reservasDe(vigentes.map((r) => r.id)), solicitudesConfirmadasDe(vigentes.map((r) => r.ref))]);
  // Fuera de COMPRADO solo cuenta si el operador ya la confirmó (lo demás es cotización).
  // REQ-12495: una «closed» solo sale si hubo cobro o cancelación.
  const cerradas = vigentes.filter((r) => r.status === "closed");
  const pagos = cerradas.length ? await prisma.payment.findMany({ where: { requestId: { in: cerradas.map((r) => r.id) } }, select: { requestId: true, status: true } }) : [];
  const estadoCerrada = new Map(cerradas.map((r) => [r.id, estadoDeCerrada(r.notes, pagos.filter((p) => p.requestId === r.id).map((p) => p.status))]));
  const compradas = vigentes.filter((r) => (r.status === "closed" ? !!estadoCerrada.get(r.id) : COMPRADO.includes(r.status) || solicitudes.has(r.ref)));
  const piezas: Pieza[] = await Promise.all(compradas.map(async (r) => {
    const ficha = await fichaDeSolicitud(r.tripId, lang).catch(() => null);
    const estado = estadoCerrada.get(r.id) ?? estadoDeSolicitud(r.status, octo.get(r.id)?.status ?? (solicitudes.has(r.ref) ? "CONFIRMED" : undefined));
    return { ref: r.ref, titulo: r.tripTitle, opcion: r.optionName, fecha: r.date, fechaFin: r.endDate && r.endDate !== r.date ? r.endDate : null,
      hora: r.time || null, estado, hotel: r.hotel || null, proveedor: ficha?.providerId ?? null, operador: null, ficha, avisos: [], extras: addonsFromNotes(r.notes),
      // REQ-12530: el comprobante solo existe para lo reservado por API con el operador (misma ruta de «Mis reservas»).
      voucher: octo.get(r.id)?.status === "CONFIRMED" && octo.get(r.id)?.supplierReference ? `/mi-cuenta/reservas/${encodeURIComponent(r.ref)}/voucher` : null };
  }));
  // REQ-12495: compras del carrito, de cualquier proveedor.
  const db = await dbCarrito();
  const autorizaciones = await autorizacionesDe(db, base.email);
  const refs = autorizaciones.flatMap((a) => a.lineas.map((_, i) => refDePieza(a.folio, i + 1)));
  const [confirmadas, canceladas] = await Promise.all([solicitudesConfirmadasDe(refs), canceladasPorTitular(db, autorizaciones.map((a) => a.folio))]);
  for (const { ruta, ...p } of piezasDeCarrito(autorizaciones, confirmadas, desde, canceladas))
    piezas.push({ ...p, opcion: null, fechaFin: null, hora: null, hotel: null, ficha: await fichaDeRuta(ruta, lang), avisos: [] });
  const libres = await prisma.freetourBooking.findMany({ where: { email: base.email, eventDate: { gte: desde } }, take: 40 });
  for (const b of libres) {
    const tour = b.tourExternalId
      ? await prisma.tour.findUnique({ where: { providerId_externalId: { providerId: "freetour", externalId: b.tourExternalId } }, select: { slug: true, providerTitle: true } }).catch(() => null)
      : null;
    const load = tour?.slug ? (await loadTourFicha(await tourFichaDeps(), tour.slug, lang, { freetour: true }).catch(() => null))?.load : null;
    let avisos: string[] = [];
    // REQ-12283: los mensajes reales del guía se muestran (solo lectura); el puente a WhatsApp sigue en prueba (REQ-12275).
    if (b.status === "active") {
      const ms = await conversacionDeps(env).mensajes(b.refNumber).catch(() => []);
      avisos = ms.filter((m) => !m.isOwn && !pidePago(m.message)).map((m) => paraViajero(m.message)).filter(Boolean);
    }
    piezas.push({ ref: b.refNumber, titulo: load?.ok ? load.ficha.title : "Free tour", opcion: null, fecha: b.eventDate!.slice(0, 10), fechaFin: null,
      hora: b.eventDate!.slice(11, 16) || null, estado: estadoDeFreetour(b.status), hotel: null, proveedor: "freetour",
      operador: tour?.providerTitle ?? null, ficha: load?.ok ? load.ficha : null, avisos,
      voucher: b.status === "active" ? `/reserva/${b.manageToken}/voucher` : null });
  }
  // REQ-12502: cambios de fecha que la vigilancia diaria ya avisó por correo.
  const marcas = await prisma.freetourBookingEmail.findMany({ where: { refNumber: { in: piezas.map((p) => p.ref) }, kind: { startsWith: "viaje_vigilancia_fecha_" } }, select: { refNumber: true, kind: true }, orderBy: { sentAt: "asc" } });
  for (const p of piezas) p.cambio = cambioDeMarcas(marcas.filter((m) => m.refNumber === p.ref).map((m) => m.kind));
  return { nombre: base.firstName, lang, al: new Date(now.getTime() - 6 * 3600_000).toISOString().slice(0, 10) /* CDMX */, dias: itinerario(piezas, lang) };
}
