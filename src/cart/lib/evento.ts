/**
 * REQ-11738 · Tour de pago que cobra su operador en su propia página (en euros): entra al carrito para que el viaje
 * tenga un gran total, pero nunca se cobra con lo nuestro; se paga enseguida, en un segundo pago. Puro.
 * shortcut: solo grupos que pagan todo en línea; con anticipo o pago a la llegada se reserva directo en su página.
 */
import { z } from "zod";
import { checkEvent } from "@/booking/lib/event-check";
import { paidTerms } from "@/booking/lib/paid-price";
import type { EventInfo } from "@/booking/lib/event-info";
import type { IzFTEventDetail } from "@/lib/api/schemas/FTEvent.Schema";
import { CalendarAvailabilityService } from "@/lib/services/calendar/CalendarAvailabilityService";
import type { AddInput, PricedPiece } from "./server-store";

const tourId = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);
/** El horario elegido: con esto se vuelve a abrir su página de reserva. */
export const eventoDeLinea = z.object({ id: z.number().int().positive(), hora: z.string().min(1).max(12), idioma: z.string().min(1).max(40), tour: tourId });
export type EventoDeLinea = z.infer<typeof eventoDeLinea>;

const peticion = z.object({ source: z.literal("evento"), tour: tourId, evento: z.number().int().positive(), adults: z.number().int().min(1).max(20), lang: z.enum(["es", "en"]).default("es") });
export type PeticionEvento = z.infer<typeof peticion>;
/** null = la petición no es de un horario (sigue el camino de la ficha). */
// REQ-11738
export function leerPeticionEvento(raw: unknown): PeticionEvento | "invalida" | null {
  if ((raw as { source?: unknown } | null)?.source !== "evento") return null;
  const r = peticion.safeParse(raw);
  return r.success ? r.data : "invalida";
}

/** Lo que el servidor lee en vivo: el horario con sus precios y lugares, y el tour del catálogo. */
export interface EventoLeido {
  detalle: IzFTEventDetail; info: EventInfo;
  tour: { externalId: number; title: string; image: string | null; operator: string | null; country: string | null; city: string | null };
}

// REQ-11738
export function piezaDeEvento(e: EventoLeido, p: PeticionEvento): { input: AddInput; piece: PricedPiece } | "sin_lugar" | "directo" {
  const c = checkEvent(e.detalle, { adults: p.adults, children: 0, hasPhone: true });
  if (!c.ok) return "sin_lugar";
  const t = paidTerms(e.detalle, p.adults, 0, c.price);
  // REQ-12539: el free tour (sin precio) también entra; con anticipo o pago a la llegada se reserva directo.
  if (!t.ok || t.payNow < t.fullPrice) return "directo";
  const { externalId, title, image, operator, country, city } = e.tour;
  return {
    input: { ref: `freetour-${externalId}`, date: e.info.date.slice(0, 10), adults: p.adults, children: 0, kind: "experiencia" },
    piece: {
      provider: "freetour", title, quote: false, amount: t.payNow, currency: "EUR",
      ...(country ? { country } : {}), ...(city ? { city } : {}),
      ficha: { path: `/tours/${p.tour}`, ...(image ? { image } : {}), ...(operator ? { operator } : {}) },
      evento: { id: p.evento, hora: CalendarAvailabilityService.formatTime(e.info.date), idioma: e.info.language, tour: p.tour },
    },
  };
}

/** La página de reserva de ese horario, ya con las personas, como segundo pago del viaje. */
// REQ-11738
export function hrefEvento(e: EventoDeLinea, date: string, adults: number, pago = true): string {
  return `/events/${e.id}?${new URLSearchParams({ language: e.idioma, date, time: e.hora, tour: e.tour, adultos: String(adults), ...(pago ? { segundo: "1" } : {}) })}`;
}
