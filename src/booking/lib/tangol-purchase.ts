/**
 * REQ-10964 · Ola 8, paso de reserva único, PR 4: reglas puras del cobro con retención de un tour de Tangol (frente
 * #535; plan `docs/plan-reservas-tangol-2026-11.md` §2 pasos 6 y 7; gates firmados el 14-11-2026 en #553: G1 = B
 * (retención en la tarjeta y captura solo si Tangol confirma), G2 = B (Tangol en USD; el cobro en MXN con tipo de
 * cambio y colchón lo hace `chargeAmount`), G10 = A (re-cotizar en vivo antes de pagar y avisar si cambió), G11 = A
 * (la reserva vive en `TripRequest` + `Payment`, sin tabla nueva); REQ-10766: nada se cobra a ciegas; ruta crítica 3
 * de REQ-10955). Puro: aquí no hay Tangol, Stripe ni base; el orquestador (`src/booking/tangol-purchase.ts`) recibe
 * todo por parámetro.
 */
import type { FichaKeyFacts } from "@/ficha/lib/model"; // REQ-11775
import type { PayCurrency } from "@/payments/lib/checkout";
import type { TangolDetailsInput, TangolTraveller } from "./tangol-details";
import { travellersMachineLine } from "./tangol-travellers";
import { guardianRecord } from "@/trips/lib/guardian";

/** Lo que el orquestador necesita saber del tour (de la ficha; nunca neto ni comisión, REQ-1543). */
export interface TangolTourInfo {
  id: string;
  slug: string;
  title: string;
  externalId: number;
  ages: FichaKeyFacts["ages"];
  allowedAge?: FichaKeyFacts["allowedAge"]; // REQ-11775
}

/** Por qué no se abrió el cobro; cada código se traduce a un `?error=` del paso «tus datos». */
export type PurchaseCode = "disabled" | "not-found" | "unavailable" | "not-offered" | "price-changed" | "child-age" | "age" | "hotel" | "stripe-error";

/** El total que vio el cliente, tal como lo manda el formulario (campo oculto). Ilegible o negativo → null. */
// REQ-10964
export function seenTotal(raw: string | undefined): number | null {
  if (raw === undefined || !/^\d{1,7}(\.\d{1,2})?$/.test(raw.trim())) return null;
  return Number(raw.trim());
}

/** G10 = A: si el total re-cotizado difiere en más de un centavo del que vio el cliente (o no lo mandó), se avisa y no se cobra. */
// REQ-10964
export function priceChanged(seen: number | null, total: number): boolean {
  if (seen === null) return true;
  return Math.abs(seen - total) > 0.005;
}

const PAY: readonly PayCurrency[] = ["MXN", "USD", "EUR"];

/** Moneda de la tarifa pública que Stripe puede cobrar aquí (en MXN con tipo de cambio, G2 = B); otra, null. */
// REQ-10964
export function payCurrency(currency: string | null | undefined): PayCurrency | null {
  const c = (currency ?? "").trim().toUpperCase();
  return (PAY as readonly string[]).includes(c) ? (c as PayCurrency) : null;
}

const KIND_ES = { adult: "adulto", child: "niño", infant: "bebé" } as const;

/** G8 = B: los viajeros con nombre y tipo, legibles para el equipo y para `MakeBooking` (PR 4a). */
// REQ-10964
export function travellersNote(travellers: readonly TangolTraveller[]): string {
  const partes = travellers.map((t) => {
    const edad = t.kind === "child" && t.age !== null ? `, ${t.age} años` : "";
    return `${t.firstName} ${t.lastName} (${KIND_ES[t.kind]}${edad})`;
  });
  return `Viajeros: ${partes.join("; ")}`;
}

export interface TangolRequestRowInput {
  input: TangolDetailsInput;
  tour: TangolTourInfo;
  option: { code: string; name: string; startTime: string | null };
  quote: { total: number; currency: PayCurrency };
  id: string;
  ref: string;
  /** REQ-11410: hora de la confirmación del tutor (la del servidor al dar de alta). */
  at: Date;
}

/** La fila de `TripRequest` de una reserva de Tangol (G11 = A): `kind` «reserva» para que aplique la retención (REQ-3482). */
// REQ-10964
export function tangolRequestRow(i: TangolRequestRowInput): Record<string, unknown> {
  const { input, tour, option, quote } = i;
  const guardian = guardianRecord(input.people, { confirmed: input.guardian, lang: input.language, channel: "reservar", at: i.at });
  return {
    id: i.id,
    ref: i.ref,
    tripId: tour.id,
    tripCode: tour.slug,
    tripTitle: tour.title,
    kind: "reserva",
    status: "new",
    date: input.date,
    time: option.startTime ?? "",
    serviceType: "group",
    optionId: option.code,
    optionName: option.name,
    adults: input.people.adults,
    children: input.people.children,
    infants: input.people.infants,
    childAges: input.travellers.filter((t) => t.kind === "child" && t.age !== null).map((t) => t.age as number),
    firstName: input.holder.firstName,
    lastName: input.holder.lastName,
    email: input.holder.email,
    phone: input.holder.phone,
    hotel: input.hotel,
    comments: input.comments,
    language: input.language,
    estimate: quote.total,
    currency: quote.currency,
    consent: true,
    // REQ-11410: con un menor, la confirmación del padre, madre o tutor se guarda con la reserva (texto, idioma, canal, hora).
    ...(guardian ? { minorGuardian: guardian } : {}),
    // REQ-11143: además, la línea de máquina con nombre y apellido por separado para MakeBooking (PR 4c-ii).
    notes: `Reserva de Tangol por API (tour ${tour.externalId}, opción ${option.code}). ${travellersNote(input.travellers)}\n${travellersMachineLine(input.travellers)}`,
  };
}
