/**
 * I/O · REQ-11415 · REQ-11416 (frente #1206): el envío del aviso a Mila (POST <origen de MILA_AVISOS_URL>/api/avisos/reserva,
 * firmado con MILA_AVISOS_SECRET) para las compras con API y los correos del acompañamiento. Sin variable nueva (el Worker
 * está en el tope de 128): el interruptor es la constante de abajo, en false hasta que Mila tenga encendidos
 * RESERVA_SOLICITUD_AVISOS_ON y PLANTILLAS_POSTCOMPRA_ON (zoefel-mila REQ-075, REQ-100) y Meta apruebe las plantillas.
 * Nunca lanza: si Mila no lo manda (enviado:false, 404, 503 o falla de red) no pasa nada más; el correo sale igual.
 */
import { urlAvisosReserva, type CuerpoAvisoMila } from "@/reservas-proveedor/lib/aviso-cliente";
import { ITINERARIO_ON, rutaItinerario } from "@/itinerario/lib/link";
import { linkSecret } from "@/ops/lib/purpose-key";
import { extrasAvisoMila, type ExtrasAvisoMila } from "./lib/aviso-mila-extras";

/**
 * Interruptor en código (REQ-11415, REQ-11416). Apagado: el sitio no llama a Mila después de la compra.
 * 16-12-2026 (PO en las tarjetas del hilo: «Sí, primero prueba y luego real» y «Sí, junto con los avisos»): encendido. Mila
 * decide si escribe: con RESERVA_SOLICITUD_AVISOS_ON = "prueba" solo a los números del PO (zoefel-mila #265). Regreso: false.
 */
// REQ-11415
export const AVISOS_MILA_POSTCOMPRA_ON = true;

type Env = Record<string, string | undefined>;
export type EnviarAvisoMila = (cuerpo: CuerpoAvisoMila) => Promise<unknown>;

/** El POST firmado a Mila; undefined sin MILA_AVISOS_URL https. Lanza si Mila responde un error (para quien quiera saberlo). */
// REQ-11415
export function enviarAvisoMila(env: Env, f?: typeof fetch, extras: Extras = extrasDesdeD1(env)): EnviarAvisoMila | undefined {
  const url = urlAvisosReserva(env.MILA_AVISOS_URL);
  if (!url) return undefined;
  return async (cuerpo) => {
    // REQ-11415 (zoefel-mila REQ-100 v2): foto del viaje y botón; si falla, el aviso sale igual sin ellos.
    const mas = await extras(cuerpo).catch(() => ({}));
    const res = await (f ?? fetch)(url, { method: "POST", headers: { authorization: `Bearer ${env.MILA_AVISOS_SECRET ?? ""}`, "content-type": "application/json" },
      body: JSON.stringify({ ...cuerpo, ...mas }), signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`avisos/reserva ${res.status}`);
    return res.json().catch(() => null);
  };
}

/** REQ-11415 · REQ-11416: el aviso de después de la compra, solo con el interruptor encendido; nunca lanza. */
// REQ-11415 REQ-11416
export function avisoMilaPostcompra(env: Env, on: boolean = AVISOS_MILA_POSTCOMPRA_ON, f?: typeof fetch): EnviarAvisoMila | undefined {
  const enviar = on ? enviarAvisoMila(env, f) : undefined;
  if (!enviar) return undefined;
  return async (cuerpo) => {
    try { return await enviar(cuerpo); }
    catch (e) { console.warn(`[aviso a Mila] ${cuerpo.folio} ${cuerpo.estado}: ${(e as Error).message}; sigue el correo`); return null; }
  };
}

type Extras = (c: CuerpoAvisoMila) => Promise<ExtrasAvisoMila>;

/**
 * REQ-11415 · REQ-11416 (PO 16-12-2026 «Sí, foto del tour y mapa»): la foto del viaje del folio (D1: TripRequest → Trip) y,
 * en la reseña, su enlace firmado de 60 días (REQ-11405). Nunca lanza (enviarAvisoMila también lo atrapa).
 */
// REQ-11415 REQ-11416
export function extrasDesdeD1(env: Env): Extras {
  return async (c) => {
    const siteUrl = (env.SITE_URL ?? "").replace(/\/+$/, "");
    if (!siteUrl) return {};
    const { getPrisma } = await import("@/lib/prisma");
    const prisma = getPrisma();
    const req = await prisma.tripRequest.findUnique({ where: { ref: c.folio }, select: { tripId: true } }).catch(() => null);
    const trip = req ? await prisma.trip.findUnique({ where: { id: req.tripId }, select: { images: true } }).catch(() => null) : null;
    let resenaUrl: string | null = null;
    if (c.estado === "resena") {
      const [{ tripReviewDeps }, { signTripReviewLink }] = await Promise.all([import("@/reviews/trip-deps"), import("@/reviews/trip")]);
      const rd = tripReviewDeps();
      resenaUrl = rd.secret && rd.siteUrl ? await signTripReviewLink(c.folio, rd).catch(() => null) : null;
    }
    let itinerario: string | null = null;
    if (ITINERARIO_ON && (req || /^\d/.test(c.folio))) { // REQ-12281 REQ-12283 (folio de free tour)
      const secret = linkSecret(env, "itinerary-link");
      itinerario = secret ? await rutaItinerario(c.folio, secret, new Date()) : null;
    }
    return extrasAvisoMila({ estado: c.estado, imagesJson: trip?.images, resenaUrl, siteUrl, itinerario });
  };
}
