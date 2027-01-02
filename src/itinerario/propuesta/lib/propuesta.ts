/** Puro · REQ-12510: la propuesta que ve el cliente, con el viaje de su solicitud y el enlace de pago ya creado. */
import type { DetalleLang } from "@/acompanamiento/lib/detalle";
import { withoutOperatorName } from "@/ficha/lib/operator";
import { leerAcompanante, tokenAcompanante } from "@/itinerario/lib/link";
import { sinContacto } from "@/itinerario/lib/sin-contacto";
import { itinerario, type FichaItinerario } from "@/itinerario/lib/view";

/** Interruptor en código (el Worker está en el tope de 128 variables). Encender requiere el OK del PO. */
// REQ-12510
export const PROPUESTA_ON: boolean = false;

const DIAS_ENLACE = 30;

// REQ-12510: mismo cifrado que el enlace de acompañante; el prefijo impide usar uno por el otro.
export const tokenPropuesta = (ref: string, now: Date, secret: string): Promise<string> =>
  tokenAcompanante(`p:${ref}`, new Date(now.getTime() + DIAS_ENLACE * 86_400_000).toISOString().slice(0, 10), secret);
export async function leerPropuesta(token: string, secret: string, now: Date): Promise<string | null> {
  const ref = (await leerAcompanante(token, secret, now))?.ref;
  return ref?.startsWith("p:") ? ref.slice(2) : null;
}

export interface SolicitudPropuesta { ref: string; status: string; firstName: string; tripTitle: string; date: string; endDate: string | null; adults: number; children: number; infants: number }
export interface PagoPropuesta { kind: string; amountCentavos: number; status: string; expiresAt: Date; checkoutUrl: string }
export type FichaPropuesta = FichaItinerario & { providerId?: string | null; itinerary: { day: number; title: string | null; text: string }[] };

// REQ-12510: `pagos` llega del más nuevo al más viejo.
export function vistaPropuesta(s: SolicitudPropuesta, ficha: FichaPropuesta | null, pagos: readonly PagoPropuesta[], now: Date, lang: DetalleLang) {
  if (/cancel|refund/.test(s.status) || pagos.some((p) => p.status === "refunded")) return null;
  const vivo = pagos.find((p) => p.status === "pending" && p.expiresAt > now);
  const pagado = pagos.find((p) => p.status === "paid");
  const vencido = pagos.find((p) => p.status === "pending" || p.status === "expired");
  const pago = vivo ?? pagado ?? vencido ?? null;
  // Foto con permiso, «Incluye» sin contacto y «Operado por»: las mismas reglas del itinerario.
  const pieza = itinerario([{ ref: s.ref, titulo: s.tripTitle, opcion: null, fecha: s.date, fechaFin: s.endDate, hora: null, estado: "pendiente", hotel: null, proveedor: ficha?.providerId ?? null, operador: null, ficha, avisos: [] }], lang)[0].piezas[0];
  const limpio = (t: string) => sinContacto(withoutOperatorName(t, ficha?.operator, lang));
  return {
    ref: s.ref, nombre: s.firstName, titulo: s.tripTitle, fecha: s.date, fechaFin: s.endDate, viajeros: s.adults + s.children + s.infants,
    ciudad: pieza.ciudad, foto: pieza.foto, credito: pieza.credito, incluye: pieza.incluye, operador: pieza.operador,
    dias: (ficha?.itinerary ?? []).map((d) => ({ day: d.day, title: d.title ? limpio(d.title) : null, text: limpio(d.text) })),
    estado: vivo ? "por_pagar" as const : pagado ? "pagada" as const : vencido ? "vencida" as const : "por_confirmar" as const,
    concepto: pago?.kind ?? null, centavos: pago?.amountCentavos ?? null, pagoUrl: vivo?.checkoutUrl ?? null,
  };
}
export type Propuesta = NonNullable<ReturnType<typeof vistaPropuesta>>;
