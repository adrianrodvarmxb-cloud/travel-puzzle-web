/**
 * REQ-10570 / REQ-11150 · Matriz G6 de reservas de Tangol en ModoTest: qué casos se prueban y cómo se juzga cada uno.
 * Puro: no llama a la pasarela (eso lo hace `src/scripts/tangol-matriz-g6.ts`). Los viajeros son de prueba y el correo
 * es del equipo: nunca datos de clientes. Una respuesta sin ModoTest es fatal: se cancela y se detiene todo.
 */
import type { BookingOutcome, MakeBookingInput, TravellerInput } from "./booking";
import type { ProviderCalendar } from "@/tours/lib/provider-availability";

export type Esperado = Extract<BookingOutcome, "confirmed" | "rejected">;
export interface CasoMatriz { nombre: string; espera: Esperado; input: MakeBookingInput }

/** REQ-11301: id de servicio que no existe en Tangol (para el caso «opción sin tarifa» con formato Tangol). */
export const SERVICIO_INEXISTENTE = 999999999;
const personaBase = (ageBand: TravellerInput["ageBand"], n: number): TravellerInput => ({ ageBand, firstName: `Viajero${n}`, lastName: "Prueba" });
// REQ-11161: viajero de prueba con todos los campos (fecha de nacimiento según la banda, documento, género, nacionalidad, hotel).
const NACIMIENTO = { ADU: "1985-05-10", CHD: "2018-05-10", INF: "2025-05-10" } as const;
const personaCompleta = (ageBand: TravellerInput["ageBand"], n: number): TravellerInput => ({
  ...personaBase(ageBand, n), birthDate: NACIMIENTO[ageBand], docType: "0", docNumber: `TP00000${n}`, nationality: "MX", hotel: "Hotel de prueba", email: "reservas@travelpuzzle.com.mx", phone: "+525500000000",
});

// REQ-11161: viajero igual al del ejemplo de MakeBooking de Tangol (11-12-2026): fechas con hora, emisión y vencimiento del documento.
const personaTangol = (ageBand: TravellerInput["ageBand"], n: number): TravellerInput => ({
  ...personaBase(ageBand, n), birthDate: `${NACIMIENTO[ageBand]}T00:00:00`, docIssuedDate: "2020-01-01T00:00:00", docExpirationDate: "2030-01-01T00:00:00", hotel: "TravelerHotel", email: "reservas@travelpuzzle.com.mx", phone: "+525500000000",
});

// REQ-10570
// REQ-11160: `opcion` «ambos» manda el código también en TourOption (diagnóstico de «Option NOT Found»).
// REQ-11160: `tipo` es el TourType de Tangol (MULTISERVICE=0, PACKAGE=1, SERVICE=2, TICKET=3, OPTION=4); sin él, la carga usa 4.
// REQ-11161: `cotizacion` (AAAA-MM-DD) va en QuotationDate e `idiomaTour` (TourLanguage 0–6) en cada tour; sin ellos, sin fecha y 2 (ESP).
// REQ-11161: `opcion` «opcion» = código solo en TourOption; «descripcion» = nombre de la opción en TourOption; `hora` HH:MM va en TourDate.
// REQ-11161: `idioma` y `moneda` son el LanguageCode y el Currency de la reserva (texto); sin ellos, «ESP» y «USD» como hasta hoy.
export function planMatriz(p: { tourId: number; date: string; optionCode: string; fechaNoOfrecida: string; ref: string; tipo?: number; opcion?: "codigo" | "ambos" | "opcion" | "descripcion" | "vacio"; descripcion?: string; hora?: string; idReserva?: "tour" | "opcion"; idioma?: string; moneda?: string; cotizacion?: string; idiomaTour?: number; paxIn?: "sgl" | "dbl" | "none"; monedaTour?: 0 | 1; viajerosCompletos?: boolean; recogida?: { lugar: string; hora?: string }; formatoTangol?: { offset: string; resellerId: string; supplierId: string; timestamp: string; externalReference?: string } }): CasoMatriz[] {
  const persona = p.formatoTangol ? personaTangol : p.viajerosCompletos ? personaCompleta : personaBase; // REQ-11161
  // REQ-11301: con formato Tangol el TourId es el id del servicio y la opción va vacía; «opción sin tarifa» = servicio inexistente.
  const caso = (nombre: string, espera: Esperado, slug: string, travellers: TravellerInput[], date = p.date, optionCode = p.optionCode, tourId = p.tourId): CasoMatriz => ({
    nombre,
    espera,
    input: {
      idempotencyKey: `${p.ref}-${slug}`,
      bookingReference: `${p.ref}-${slug}`,
      languageCode: p.idioma ?? "ESP",
      currency: p.moneda ?? "USD",
      contactEmail: "reservas@travelpuzzle.com.mx",
      comments: "PRUEBA AUTOMATICA EN MODOTEST - NO OPERAR",
      travellers,
      tour: { tourId, optionCode, date, currency: p.monedaTour ?? 1, tourLanguage: p.idiomaTour ?? 2, ...(p.cotizacion ? { quotationDate: p.cotizacion } : {}), ...(p.paxIn ? { paxIn: p.paxIn } : {}), ...(p.tipo === undefined ? {} : { type: p.tipo }), ...(p.opcion === "ambos" ? { optionName: optionCode } : {}), ...(p.opcion === "opcion" ? { optionIn: "option" as const } : {}), ...(p.opcion === "vacio" ? { optionIn: "none" as const } : {}), ...(p.opcion === "descripcion" && p.descripcion ? { optionName: p.descripcion } : {}), ...(p.hora ? { time: p.hora } : {}), ...(p.idReserva === "opcion" ? { idFrom: "option" as const } : {}), ...(p.formatoTangol ? { tangolFormat: p.formatoTangol } : {}), ...(p.recogida ? { pickUpLocation: p.recogida.lugar, ...(p.recogida.hora ? { pickUpTime: p.recogida.hora } : {}) } : {}) },
    },
  });
  return [
    caso("adulto", "confirmed", "adu", [persona("ADU", 1)]),
    caso("niño", "confirmed", "chd", [persona("ADU", 1), persona("CHD", 2)]),
    caso("infante", "confirmed", "inf", [persona("ADU", 1), persona("INF", 2)]),
    caso("fecha no ofrecida", "rejected", "fecha", [persona("ADU", 1)], p.fechaNoOfrecida),
    caso("opción sin tarifa", "rejected", "opcion", [persona("ADU", 1)], p.date, p.formatoTangol ? p.optionCode : `${p.optionCode}-NO-EXISTE`, p.formatoTangol ? SERVICIO_INEXISTENTE : p.tourId), // REQ-11301
  ];
}

// REQ-10570
// REQ-11301: Tangol responde ModoTest=false en sus respuestas de ERROR (sin reserva); solo es fatal si además confirmó.
export function evaluarCaso(espera: Esperado, r: { outcome: BookingOutcome; modoTest: boolean | null }): { ok: boolean; fatal: boolean } {
  if (r.modoTest === false && r.outcome === "confirmed") return { ok: false, fatal: true };
  return { ok: r.outcome === espera, fatal: false };
}

// REQ-10570
export function primerDiaOfrecido(cal: ProviderCalendar | null): string | null {
  for (const m of cal?.months ?? []) for (const d of m.days) if (d.bookable) return d.date;
  return null;
}

/** REQ-11150: Tangol rechaza un servicio inexistente con un 400 («Tour Id not found») que la pasarela entrega como error; eso es un rechazo, un corte de red no. */
// REQ-11150
export const rechazoDeTangol = (mensaje: string): boolean => /\(Tangol:.*not found\b/i.test(mensaje);
